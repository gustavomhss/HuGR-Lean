// The system Ruby PTY API allocates a non-controlling output terminal. Keep
// Bun in the original foreground job and inherit its original stdin as fd 0.
export const outputTerminalProgram = String.raw`
require "pty"
require "io/console"
require "socket"

rows, cols, mode, executable, rubyopt, rubylib, *arguments = ARGV
control = Socket.for_fd(3)
control.sync = true
STDOUT.binmode
STDOUT.sync = true
environment = {
  "RUBYOPT" => rubyopt.start_with?("=") ? rubyopt[1..-1] : nil,
  "RUBYLIB" => rubylib.start_with?("=") ? rubylib[1..-1] : nil,
}
group_signals = {}
pending_signals = {}
%w[INT QUIT TERM HUP].each do |signal|
  Signal.trap(signal) { group_signals[signal] = Process.clock_gettime(Process::CLOCK_MONOTONIC) }
end
target = nil
master = slave = nil
connected = true
document = mode == "document" ? LeanTerminalDocument.new : nil

def forward_signal(target, signal)
  Process.kill(signal, target) if target
rescue Errno::ESRCH
  # The target can exit before a forwarded signal arrives.
end

def notify_wrapper(control, message)
  control.puts message
rescue Errno::EPIPE, Errno::ECONNRESET
  # The terminal broker can finish after its wrapper is gone.
end

begin
  master, slave = PTY.open
  slave.raw!
  slave.winsize = [Integer(rows), Integer(cols)]
  control.puts "ready"
  exit 125 unless control.gets == "start\n"
  target = Process.spawn(environment, executable, *arguments,
                         in: STDIN, out: slave, err: slave, close_others: true)
  # When the shell recovers the foreground after wrapper death, the broker
  # still needs to drain to that terminal, even with stty tostop.
  Signal.trap("TTOU", "IGNORE") if document
  output = true
  status = nil
  exited_at = nil
  while output || !status
    if target && (reaped = Process.waitpid2(target, Process::WNOHANG))
      target = nil
      status = reaped[1]
      exited_at = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      # This marks native completion, not terminal delivery. The wrapper must
      # still wait for done/late before finishing or handing off the command.
      notify_wrapper(control, "exited #{status.exitstatus || "-"} #{status.termsig || "-"}") if connected
      slave.close
    end
    inputs = []
    inputs << control if connected
    inputs << master if output
    readable = IO.select(inputs, nil, nil, 0.025)&.first || []
    if readable.include?(control)
      line = begin
        control.gets
      rescue Errno::ECONNRESET
        nil
      end
      if !line
        break unless document
        connected = false
        document.flush
      elsif (size = /\A([1-9][0-9]{0,4}) ([1-9][0-9]{0,4})\n\z/.match(line))
        master.winsize = [size[1].to_i, size[2].to_i]
        # Bun may have received the real terminal SIGWINCH before this update.
        forward_signal(target, "WINCH")
      elsif (forward = /\Asignal (INT|QUIT|TERM|HUP)\n\z/.match(line))
        document.flush if document
        pending_signals[forward[1]] = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      end
    end
    now = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    pending_signals.delete_if do |signal, received|
      next false if now - received < 0.05
      # The terminal delivers keyboard signals to the whole job. Forward
      # only a signal addressed to the wrapper itself.
      observed = group_signals.delete(signal)
      forward_signal(target, signal) unless observed && observed >= received - 0.25
      true
    end
    if readable.include?(master)
      begin
        chunk = master.readpartial(16384)
        if document
          document.take(chunk, now)
        else
          STDOUT.write(chunk)
        end
      rescue EOFError, Errno::EIO
        output = false
      end
    end
    document.idle(now) if document
    if output && exited_at && now - exited_at >= 0.15
      if document
        document.flush
        notify_wrapper(control, "late #{status.exitstatus || "-"} #{status.termsig || "-"}") if connected
        STDOUT.reopen(File::NULL, "w")
        exited_at = nil
        next
      end
      # A descendant can outlive Bun. Finish the foreground command without
      # dropping its later output or holding the user's shell on the PTY.
      control.puts "late #{status.exitstatus || "-"} #{status.termsig || "-"}"
      STDOUT.reopen(File::NULL, "w")
      until (line = control.gets).nil? || line == "handoff
"; end
      terminal = IO.for_fd(4, "w")
      terminal.binmode
      terminal.sync = true
      begin
        loop { terminal.write(master.readpartial(16384)) }
      rescue EOFError, Errno::EIO
        # Every remaining byte has been forwarded.
      end
      break
    end
  end
  if status && !output
    document.finish(connected && status.success?) if document
    if document
      notify_wrapper(control, "done #{status.exitstatus || "-"} #{status.termsig || "-"}") if connected
    else
      control.puts "done #{status.exitstatus || "-"} #{status.termsig || "-"}"
    end
  end
rescue Errno::EPIPE, Errno::ECONNRESET
  # If the foreground wrapper disappeared, leave cleanup to ensure below.
rescue SystemCallError
  # An unsuccessful or incomplete relay never sends a completion record.
ensure
  if target
    begin
      unless Process.waitpid(target, Process::WNOHANG)
        Process.kill(:KILL, target)
        Process.waitpid(target)
      end
    rescue Errno::ESRCH, Errno::ECHILD
      # The direct child has already exited.
    end
  end
  master.close if master && !master.closed?
  slave.close if slave && !slave.closed?
  control.close unless control.closed?
end
`;
