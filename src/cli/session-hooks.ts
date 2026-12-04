export const sessionTokenKey = "HUGR_LEAN_SESSION_TOKEN";
export const sessionActiveKey = "HUGR_LEAN_SESSION_ACTIVE";

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const dollar = "$";

export function sessionStartup(enabled: string): string {
  return `# >>> hugr-lean terminal session >>>
if [ -n "${dollar}{HUGR_LEAN_SESSION_TOKEN-}" ]; then
  _hugr_lean_session_token=$HUGR_LEAN_SESSION_TOKEN
  unset HUGR_LEAN_SESSION_TOKEN
  case $- in
    *i*)
      _hugr_lean_tty=$(/usr/bin/tty)
      function _hugr_lean_begin() {
        local lean_context=${dollar}{2-}
        case $lean_context in *[!0-9a-f-]*) return 0 ;; esac
        if [ "${dollar}{#lean_context}" -gt 36 ]; then return 0; fi
        case "$1" in
          *[!A-Za-z0-9_@./+\\ -]*|*'  '*|*' ') return 0 ;;
          'bun install'|'bun build'|'bun test'|'bun install '*|'bun build '*|'bun test '*) ;;
          *) return 0 ;;
        esac
        if [ ! -f ${quote(enabled)} ] || [ "${dollar}{#1}" -gt 360 ] ||
           [ ! /dev/fd/0 -ef "$_hugr_lean_tty" ] ||
           [ ! /dev/fd/1 -ef "$_hugr_lean_tty" ] ||
           [ ! /dev/fd/2 -ef "$_hugr_lean_tty" ] ||
           alias bun >/dev/null 2>&1 || typeset -f bun >/dev/null 2>&1 ||
           [ -n "$(builtin jobs -rp; builtin jobs -sp)" ]; then
          return 0
        fi
        _hugr_lean_sequence=$((${dollar}{_hugr_lean_sequence:-0} + 1))
        _hugr_lean_id=$_hugr_lean_sequence
        builtin printf '\\033]777;hugr-lean;%s;begin;%s;%s;%s\\007' "$_hugr_lean_session_token" "$_hugr_lean_id" "$lean_context" "$1" >/dev/tty
      }
      function _hugr_lean_end() {
        if [ "${dollar}{_hugr_lean_id:-0}" != 0 ]; then
          builtin printf '\\033]777;hugr-lean;%s;end;%s;%s\\007' "$_hugr_lean_session_token" "$_hugr_lean_id" "$1" >/dev/tty
          _hugr_lean_id=
        fi
      }
      if [ -n "${dollar}{ZSH_VERSION-}" ]; then
        function _hugr_lean_zsh_before() { _hugr_lean_begin "$1"; }
        function _hugr_lean_zsh_after() { _hugr_lean_end "$?"; }
        typeset -ga preexec_functions precmd_functions
        preexec_functions=( _hugr_lean_zsh_before "${dollar}{preexec_functions[@]}" )
        precmd_functions=( _hugr_lean_zsh_after "${dollar}{precmd_functions[@]}" )
      else
        function _hugr_lean_compatible_bash_prompt() {
          local lean_hook lean_systemd=0
          _hugr_lean_systemd_id=
          for lean_hook in "${dollar}{PROMPT_COMMAND[@]-}"; do
            case $lean_hook in
              '') ;;
              __systemd_osc_context_precmdline)
                [ "$lean_systemd" = 0 ] && typeset -f "$lean_hook" >/dev/null 2>&1 || return 1
                lean_systemd=1
                _hugr_lean_systemd_id=${dollar}{systemd_osc_context_cmd_id-} ;;
              *) return 1 ;;
            esac
          done
        }
        if [ -z "$(trap -p DEBUG)" ] && [[ $- != *[eT]* ]] &&
           ! shopt -q extdebug && shopt -q promptvars && _hugr_lean_compatible_bash_prompt; then
          function _hugr_lean_bash_debug() {
            if [ "${dollar}{_hugr_lean_armed-}" != 1 ] || ! _hugr_lean_compatible_bash_prompt; then return 0; fi
            _hugr_lean_armed=0
            local lean_line lean_number
            lean_line=$(HISTTIMEFORMAT= builtin history 1 2>/dev/null) || return 0
            while [[ $lean_line == [[:blank:]]* ]]; do lean_line=${dollar}{lean_line#?}; done
            lean_number=${dollar}{lean_line%%[!0-9]*}
            if [ "$lean_number" != "$_hugr_lean_prompt_history" ]; then return 0; fi
            lean_line=${dollar}{lean_line#*[!0-9]}
            while [[ $lean_line == [[:blank:]]* ]]; do lean_line=${dollar}{lean_line#?}; done
            if [ "$1" = "$lean_line" ]; then _hugr_lean_begin "$1" "$_hugr_lean_systemd_id"; fi
          }
          function _hugr_lean_bash_prompt() {
            _hugr_lean_end "$1"
            return "$1"
          }
          _hugr_lean_empty=
          # Retain the status seen by expansions in the original prompt.
          _hugr_lean_prompt_prefix='$(_hugr_lean_bash_prompt "$?")''${dollar}{_hugr_lean_empty:$((_hugr_lean_armed=1,_hugr_lean_prompt_history=HISTCMD,_hugr_lean_id=0,0)):0}'
          PS1="$_hugr_lean_prompt_prefix${dollar}{PS1-}"
          trap 'case "$BASH_COMMAND" in
            *[!A-Za-z0-9_@./+\\ -]*) ;;
            "bun install"|"bun build"|"bun test"|"bun install "*|"bun build "*|"bun test "*) _hugr_lean_bash_debug "$BASH_COMMAND" ;;
          esac' DEBUG
        fi
      fi
      ;;
  esac
fi
# <<< hugr-lean terminal session <<<
`;
}
