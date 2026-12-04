// The inner shell owns its PTY. The outer terminal transports bytes and window size.
export const sessionPtyProgram = String.raw`
require "pty"
require "io/console"
require "socket"
require "fcntl"

control = Socket.for_fd(3)
env = %w[RUBYOPT RUBYLIB].to_h do |name|
  option = ARGV.shift
  [name, option.start_with?("=") ? option[1..-1] : nil]
end
STDOUT.binmode
STDOUT.sync = true
terminal_mode = IO.popen(["/bin/stty", "-g"], &:read).strip
rows, columns = STDIN.winsize
resize = true
stop = false
Signal.trap("WINCH") { resize = true }
%w[HUP INT TERM].each { |name| Signal.trap(name) { stop = true } }

input, output, shell = PTY.spawn(env, "/bin/sh", "-c", <<~'SHELL', "hugr-lean", terminal_mode, rows.to_s, columns.to_s, *ARGV)
  [ -z "$1" ] || /bin/stty "$1"
  /bin/stty rows "$2" cols "$3"
  shift 3
  exec "$@"
SHELL
input.binmode
output.binmode
result = nil
exited_at = nil
input_flags = STDIN.fcntl(Fcntl::F_GETFL)
begin
  STDIN.raw do
    begin
      queued = "".b
      until stop
        if resize
          resize = false
          size = STDIN.winsize
          input.winsize = size if size != input.winsize
        end
        unless result
          reaped = Process.waitpid2(shell, Process::WNOHANG)
          if reaped
            result = reaped[1]
            exited_at = Process.clock_gettime(Process::CLOCK_MONOTONIC)
          end
        end
        break if exited_at && Process.clock_gettime(Process::CLOCK_MONOTONIC) - exited_at > 0.15
        readers = [input, control]
        readers << STDIN if queued.bytesize < 65536
        ready, writable = IO.select(readers, queued.empty? ? [] : [output], nil, 0.05)
        break if ready&.include?(control)
        if ready&.include?(input)
          begin
            data = input.read_nonblock(16384, exception: false)
            break if data.nil?
            STDOUT.write(data) unless data == :wait_readable
          rescue Errno::EIO
            break
          end
        end
        if ready&.include?(STDIN)
          data = STDIN.read_nonblock(16384, exception: false)
          break if data.nil?
          queued << data unless data == :wait_readable
        end
        if writable&.include?(output)
          written = output.write_nonblock(queued, exception: false)
          queued = queued.byteslice(written..) unless written == :wait_writable
        end
      end
    rescue Errno::EPIPE, Errno::EIO, Errno::ENXIO
      # The outer terminal or the inner shell disappeared.
    ensure
      output.close
      input.close
      STDOUT.reopen(File::NULL, "w")
      control.read(1) if IO.select([control], nil, nil, 5)
      control.close
    end
  end
rescue Errno::EIO, Errno::ENXIO
  # There may be no outer device left on which to restore terminal modes.
  output.close unless output.closed?
  input.close unless input.closed?
ensure
  STDIN.fcntl(Fcntl::F_SETFL, input_flags)
end
unless result
  # Closing the PTY hangs up the inner shell. Bound teardown if it ignores HUP.
  20.times do
    reaped = Process.waitpid2(shell, Process::WNOHANG)
    if reaped
      result = reaped[1]
      break
    end
    sleep 0.025
  end
  unless result
    begin
      Process.kill("KILL", shell)
    rescue Errno::ESRCH
    end
    _, result = Process.waitpid2(shell)
  end
end
exit(result.exitstatus || 128 + result.termsig)
`;
