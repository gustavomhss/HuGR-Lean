const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const dollar = "$";

export const dockerContextKey = "HUGR_LEAN_DOCKER_CONTEXT";

/** Bind foreground admission to the interactive shell that read the complete line. */
export function literalDockerContext(context: string | undefined, argv: readonly string[]): boolean {
  return context === `v1:${process.ppid}:${argv.join(" ")}` &&
    ["docker ps", "docker ps -a", "docker ps --all"].includes(argv.join(" "));
}

/** Independent from the managed Bun session; incompatible shell hooks decline. */
export function dockerContextStartup(enabled: string, executable: string): string {
  return `# >>> hugr-lean Docker context >>>
case $- in
  *i*)
    if [ -z "${dollar}{_hugr_lean_docker_hook-}" ] && [ -z "${dollar}{HUGR_LEAN_DOCKER_CONTEXT+x}" ]; then
      function _hugr_lean_docker_clear() {
        case "${dollar}{HUGR_LEAN_DOCKER_CONTEXT-}" in "v1:$$:"*) unset HUGR_LEAN_DOCKER_CONTEXT 2>/dev/null || : ;; esac
        return 0
      }
      function _hugr_lean_docker_begin() {
        case "$1" in 'docker ps'|'docker ps -a'|'docker ps --all') ;; *) return 0 ;; esac
        if [ -f ${quote(enabled)} ] && ! typeset -p HUGR_LEAN_DOCKER_CONTEXT >/dev/null 2>&1 &&
           ! alias docker >/dev/null 2>&1 && ! typeset -f docker >/dev/null 2>&1 &&
           [ "$(command -v docker)" -ef ${quote(executable)} ]; then
          export HUGR_LEAN_DOCKER_CONTEXT="v1:$$:$1"
        fi
        return 0
      }
      if [ -n "${dollar}{ZSH_VERSION-}" ]; then
        function _hugr_lean_docker_zsh_before() {
          _hugr_lean_docker_clear
          case "$(trap)" in *DEBUG*) return 0 ;; esac
          # Later preexec hooks or an earlier precmd can expose transient context.
          if [ "${dollar}{preexec_functions[-1]-}" = _hugr_lean_docker_zsh_before ] &&
             [ "${dollar}{precmd_functions[1]-}" = _hugr_lean_docker_clear ] &&
             ! typeset -f precmd >/dev/null 2>&1 && ! typeset -f TRAPDEBUG >/dev/null 2>&1; then
            _hugr_lean_docker_begin "$1"
          fi
          return 0
        }
        if ! typeset -f precmd >/dev/null 2>&1; then
          typeset -ga preexec_functions precmd_functions
          preexec_functions=( "${dollar}{preexec_functions[@]}" _hugr_lean_docker_zsh_before )
          precmd_functions=( _hugr_lean_docker_clear "${dollar}{precmd_functions[@]}" )
          _hugr_lean_docker_hook=zsh
        fi
      elif [ -n "${dollar}{BASH_VERSION-}" ] && [ -z "$(trap -p DEBUG)" ] && [[ $- != *[eT]* ]] &&
           ! shopt -q extdebug && shopt -q promptvars && [[ $SHELLOPTS == *history* ]]; then
        function _hugr_lean_docker_bash_compatible() {
          local lean_declaration
          lean_declaration=$(declare -p PROMPT_COMMAND 2>/dev/null) || lean_declaration=
          lean_declaration=${dollar}{lean_declaration#declare -}
          lean_declaration=${dollar}{lean_declaration%% *}
          case $lean_declaration in *[arA]*) return 1 ;; esac
          lean_declaration=$(declare -p PS1 2>/dev/null) || lean_declaration=
          lean_declaration=${dollar}{lean_declaration#declare -}
          lean_declaration=${dollar}{lean_declaration%% *}
          case $lean_declaration in *r*) return 1 ;; esac
        }
        # Older Bash DEBUG handlers overwrite PIPESTATUS even on a declined call.
        # Qualify that behavior in a subshell before changing any parent hooks.
        if (builtin trap ':' DEBUG; builtin false | builtin true; [[ "${dollar}{PIPESTATUS[*]}" == '1 0' ]]) &&
           _hugr_lean_docker_bash_compatible; then
          function _hugr_lean_docker_bash_prompt() {
            local lean_previous=$?
            _hugr_lean_docker_clear
            return "$lean_previous"
          }
          function _hugr_lean_docker_bash_debug() {
            _hugr_lean_docker_clear
            if [ "${dollar}{_hugr_lean_docker_armed-}" != 1 ]; then return 0; fi
            _hugr_lean_docker_armed=0
            case "$1" in 'docker ps'|'docker ps -a'|'docker ps --all') ;; *) return 0 ;; esac
            if [[ $- == *[eT]* ]] || shopt -q extdebug || ! shopt -q promptvars ||
               [[ $SHELLOPTS != *history* ]] || ! _hugr_lean_docker_bash_compatible; then return 0; fi
            case "$PROMPT_COMMAND" in _hugr_lean_docker_bash_prompt|'_hugr_lean_docker_bash_prompt;'*) ;; *) return 0 ;; esac
            local lean_line lean_number
            lean_line=$(HISTTIMEFORMAT= builtin history 1 2>/dev/null) || return 0
            while [[ $lean_line == [[:blank:]]* ]]; do lean_line=${dollar}{lean_line#?}; done
            lean_number=${dollar}{lean_line%%[!0-9]*}
            if [ "$lean_number" != "${dollar}{_hugr_lean_docker_history-}" ]; then return 0; fi
            lean_line=${dollar}{lean_line#"$lean_number"}
            case $lean_line in '  '*) lean_line=${dollar}{lean_line#'  '} ;; *) return 0 ;; esac
            if [ "$1" = "$lean_line" ]; then _hugr_lean_docker_begin "$1"; fi
            return 0
          }
          _hugr_lean_docker_empty=
          _hugr_lean_docker_prefix='${dollar}{_hugr_lean_docker_empty:$((_hugr_lean_docker_armed=1,_hugr_lean_docker_history=HISTCMD,0)):0}'
          PS1="$_hugr_lean_docker_prefix${dollar}{PS1-}"
          PROMPT_COMMAND="_hugr_lean_docker_bash_prompt${dollar}{PROMPT_COMMAND:+; $PROMPT_COMMAND}"
          _hugr_lean_docker_hook=bash
          trap '_hugr_lean_docker_bash_debug "$BASH_COMMAND"' DEBUG
        fi
      fi
    fi
    ;;
esac
# <<< hugr-lean Docker context <<<
`;
}
