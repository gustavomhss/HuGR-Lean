// Independent, explicitly requested GH pipe document broker. No global admission.
export const ghPipeBrokerProgram = String.raw`# Lean explicit GH pipe document broker. This route is never selected by
# global activation. The broker owns the native child and original stdout.
MAX_INPUT = 16 * 1024 * 1024
MAX_VIEW = 16 * 1024
IDLE = 2.0
REPLY = 12.0
CLOCK = Process::CLOCK_MONOTONIC
SIGNALS = %w[INT TERM HUP QUIT].freeze

def now
  Process.clock_gettime(CLOCK)
end

def close_io(io)
  io.close unless io.nil? || io.closed?
end

def wait_owned(pid, deadline)
  loop do
    observed = Process.waitpid2(pid, Process::WNOHANG)
    return observed[1] if observed
    return nil if now >= deadline
    sleep 0.01
  end
end

def terminate_owned(pid)
  return unless pid
  begin
    result = Process.waitpid2(pid, Process::WNOHANG)
    unless result
      Process.kill("KILL", pid)
      Process.waitpid2(pid)
    end
  rescue Errno::ECHILD, Errno::ESRCH
  end
end

# No accepted replacement before a complete bounded frame, EOF and zero
# reducer exit. A stalled/crashed reducer cannot dispose of original bytes.
def reduce_original(original, reducer, pending)
  input_r, input_w = IO.pipe
  reply_r, reply_w = IO.pipe
  [input_r, input_w, reply_r, reply_w].each(&:binmode)
  pid = Process.spawn(*reducer, in: input_r, out: reply_w, err: File::NULL, close_others: true)
  close_io(input_r)
  close_io(reply_w)
  offset, frame, deadline = 0, "".b, now + REPLY
  until reply_r.closed? && input_w.closed?
    return nil if pending.call || now >= deadline
    if offset == original.bytesize
      close_io(input_w)
    end
    read_set = reply_r.closed? ? [] : [reply_r]
    write_set = input_w.closed? ? [] : [input_w]
    break if read_set.empty? && write_set.empty?
    selected = IO.select(read_set, write_set, nil, [deadline - now, 0.05].min.clamp(0, 0.05))
    next unless selected
    if selected[1].include?(input_w)
      count = input_w.write_nonblock(original.byteslice(offset, 16384), exception: false)
      offset += count if count.is_a?(Integer)
    end
    if selected[0].include?(reply_r)
      data = reply_r.read_nonblock(16384, exception: false)
      if data.nil?
        close_io(reply_r)
      elsif data.is_a?(String)
        frame << data
        return nil if frame.bytesize > MAX_VIEW + 4
      end
    end
  end
  status = wait_owned(pid, deadline)
  pid = nil if status
  return nil unless status&.success? && offset == original.bytesize && !pending.call && frame.bytesize >= 5
  size = frame.unpack1("N")
  return nil unless size <= MAX_VIEW && size < original.bytesize && size + 4 == frame.bytesize
  frame.byteslice(4, size)
rescue SystemCallError, IOError
  nil
ensure
  [input_r, input_w, reply_r, reply_w].each { |io| close_io(io) }
  terminate_owned(pid)
end

# Native stdin stays inherited; native stdout and stderr stay separate pipes.
# For the narrow experiment any stderr disables reduction; preserve both streams.
# No claim about cross-stream ordering, arbitrary descendant or group-signal
# semantics is made. The fixture bounds the process lifetime externally.
node, reducer, module_path, executable, *arguments = ARGV
abort "invalid explicit GH broker arguments" unless [node, reducer, module_path, executable].all? { |x| x && x.start_with?("/") }
STDOUT.binmode
STDERR.binmode
STDOUT.sync = STDERR.sync = true
pending = nil
SIGNALS.each { |sig| Signal.trap(sig) { pending ||= sig } }
out_r, out_w = IO.pipe
err_r, err_w = IO.pipe
[out_r, out_w, err_r, err_w].each(&:binmode)
pid = nil
status = nil
original = "".b
held = true
last_data = nil
exited_at = nil
forwarded = false
flush = lambda do
  if held
    STDOUT.write(original)
    original.clear
    held = false
  end
end
begin
  pid = Process.spawn([executable, "gh"], *arguments, in: STDIN, out: out_w, err: err_w, close_others: true)
  close_io(out_w)
  close_io(err_w)
  until status && out_r.closed? && err_r.closed?
    if pending
      flush.call
      unless forwarded || status
        begin
          Process.kill(pending, pid)
        rescue Errno::ESRCH
        end
        forwarded = true
      end
    end
    unless status
      observed = Process.waitpid2(pid, Process::WNOHANG)
      if observed
        status = observed[1]
        pid = nil
        exited_at = now
      end
    end
    flush.call if held && ((last_data && now - last_data >= IDLE) || (exited_at && now - exited_at >= 0.15))
    streams = [out_r, err_r].reject(&:closed?)
    if streams.empty?
      sleep 0.01 unless status
      next
    end
    ready = IO.select(streams, nil, nil, 0.025)&.first || []
    ready.each do |stream|
      chunk = stream.read_nonblock(16384, exception: false)
      if chunk.nil?
        close_io(stream)
      elsif chunk.is_a?(String)
        if stream == err_r
          flush.call
          STDERR.write(chunk)
        elsif held && original.bytesize + chunk.bytesize <= MAX_INPUT
          original << chunk
          last_data = now
        else
          flush.call
          STDOUT.write(chunk)
        end
      end
    end
  end
  if held && status.success? && !pending && !original.empty?
    compact = reduce_original(original, [node, reducer, module_path, *arguments], -> { pending })
    STDOUT.write(compact || original)
    original.clear
    held = false
  else
    flush.call
  end
rescue Errno::EPIPE
  # The external sink disappeared; do not attempt a second producer.
  terminate_owned(pid)
  pid = nil
  Signal.trap("PIPE", "DEFAULT")
  Process.kill("PIPE", Process.pid)
ensure
  [out_r, out_w, err_r, err_w].each { |io| close_io(io) }
  terminate_owned(pid)
end
if status&.signaled?
  signal = Signal.signame(status.termsig)
  Signal.trap(signal, "DEFAULT") unless signal == "KILL" || signal == "STOP"
  Process.kill(signal, Process.pid)
elsif pending && !forwarded && status&.success?
  Signal.trap(pending, "DEFAULT")
  Process.kill(pending, Process.pid)
end
exit(status&.exitstatus || 125)
`;
