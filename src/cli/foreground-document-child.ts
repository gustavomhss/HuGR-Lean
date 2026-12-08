// The PTY broker owns both the original bytes and the only terminal writer.
// The wrapper can supply a complete replacement while this broker is alive.
export const documentTerminalProgram = String.raw`
class LeanTerminalDocument
  LIMIT = defined?(LEAN_DOCUMENT_LIMIT) ? LEAN_DOCUMENT_LIMIT : 4 * 1024 * 1024
  IDLE = defined?(LEAN_DOCUMENT_IDLE) ? LEAN_DOCUMENT_IDLE : 0.5
  REPLY = defined?(LEAN_DOCUMENT_REPLY) ? LEAN_DOCUMENT_REPLY : 2

  def initialize
    @terminal = IO.for_fd(4, "w")
    @terminal.binmode
    @terminal.sync = true
    @reply = IO.for_fd(5, "r")
    @reply.binmode
    @original = "".b
  end

  def take(chunk, now)
    flush if @original && @original.bytesize + chunk.bytesize > LIMIT
    if @original
      @original << chunk
      @received_at = now
    else
      @terminal.write(chunk)
    end
  end

  def idle(now)
    flush if @received_at && now - @received_at >= IDLE
  end

  def flush
    if @original
      @terminal.write(@original)
      @original = nil
    end
    @received_at = nil
  end

  def finish(eligible)
    unless eligible && @original && !@original.empty?
      flush
      return
    end
    original = @original
    replacement = nil
    deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + REPLY
    begin
      sent = send_original(original, deadline)
      STDOUT.reopen(File::NULL, "w")
      replacement = read_view(original.bytesize, deadline) if sent
    rescue Errno::EPIPE, Errno::ECONNRESET
      # The wrapper can disappear during transfer or before producing a reply.
    end
    @terminal.write(replacement || original)
    @original = nil
  end

  private

  def send_original(original, deadline)
    offset = 0
    while offset < original.bytesize
      remaining = deadline - Process.clock_gettime(Process::CLOCK_MONOTONIC)
      return false if remaining <= 0 || !IO.select(nil, [STDOUT], nil, remaining)
      chunk = original.byteslice(offset, 16384)
      written = STDOUT.write_nonblock(chunk, exception: false)
      offset += written if written != :wait_writable
    end
    true
  end

  def read_view(original_size, deadline)
    frame = "".b
    size = nil
    loop do
      remaining = deadline - Process.clock_gettime(Process::CLOCK_MONOTONIC)
      return nil if remaining <= 0 || !IO.select([@reply], nil, nil, remaining)
      chunk = @reply.readpartial(16384)
      frame << chunk
      next if frame.bytesize < 4
      size ||= frame.unpack1("N")
      return nil if size == 0 || size >= original_size || frame.bytesize > size + 4
      return frame.byteslice(4, size) if frame.bytesize == size + 4
    end
  rescue EOFError
    nil
  end
end
`;
