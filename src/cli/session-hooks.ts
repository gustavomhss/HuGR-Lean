export const sessionTokenKey = "HUGR_LEAN_SESSION_TOKEN";
export const sessionActiveKey = "HUGR_LEAN_SESSION_ACTIVE";

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";

export function sessionStartup(enabled: string): string {
  return `# >>> hugr-lean terminal session >>>
if [ -n "${"$"}{HUGR_LEAN_SESSION_TOKEN-}" ]; then
  _hugr_lean_session_token=$HUGR_LEAN_SESSION_TOKEN
  unset HUGR_LEAN_SESSION_TOKEN
  case $- in
    *i*)
      if ! alias bun >/dev/null 2>&1 && ! typeset -f bun >/dev/null 2>&1; then
        _hugr_lean_session_tty=$(/usr/bin/tty)
        function bun() {
          case ${"$"}{1-} in
            install|build|test) ;;
            *) command bun "$@"; return $? ;;
          esac
          if [ ! -f ${quote(enabled)} ] || [ ! -t 0 ] || [ ! -t 1 ] || [ ! -t 2 ] ||
             [ ! /dev/fd/0 -ef "$_hugr_lean_session_tty" ] ||
             [ ! /dev/fd/1 -ef "$_hugr_lean_session_tty" ] ||
             [ ! /dev/fd/2 -ef "$_hugr_lean_session_tty" ] ||
             [ "${"$"}{BASH_SUBSHELL:-${"$"}{ZSH_SUBSHELL:-0}}" != 0 ]; then
            command bun "$@"
            return $?
          fi
          local lean_arg lean_command=bun lean_code lean_id
          for lean_arg in "$@"; do
            case $lean_arg in
              ''|*[!A-Za-z0-9_@./+-]*) command bun "$@"; return $? ;;
            esac
            lean_command="$lean_command $lean_arg"
          done
          if [ "${"$"}{#lean_command}" -gt 360 ] || [ -n "$(builtin jobs -p)" ]; then
            command bun "$@"
            return $?
          fi
          _hugr_lean_session_sequence=$((${"$"}{_hugr_lean_session_sequence:-0} + 1))
          lean_id=$_hugr_lean_session_sequence
          builtin printf '\\033]777;hugr-lean;%s;begin;%s;%s\\007' "$_hugr_lean_session_token" "$lean_id" "$lean_command"
          command bun "$@"
          lean_code=$?
          builtin printf '\\033]777;hugr-lean;%s;end;%s;%s\\007' "$_hugr_lean_session_token" "$lean_id" "$lean_code"
          return "$lean_code"
        }
      fi
      ;;
  esac
fi
# <<< hugr-lean terminal session <<<
`;
}
