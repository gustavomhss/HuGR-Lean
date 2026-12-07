import { tokenizeCommand } from "../core/command.js";
import { admitKubectlPodsJson } from "./kubectl-native.js";

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
const dollar = "$";

export const kubectlContextKey = "HUGR_LEAN_KUBECTL_CONTEXT";

export function literalKubectlContext(context: string | undefined, argv: readonly string[]): boolean {
  const prefix = `v1:${process.ppid}:`;
  if (!context?.startsWith(prefix) || context.length > prefix.length + 4096) return false;
  const parsed = tokenizeCommand(context.slice(prefix.length));
  return !!parsed && !!admitKubectlPodsJson(parsed) && parsed.length === argv.length &&
    parsed.every((word, index) => word === argv[index]);
}

/** Extend only our exact existing hook; the installed Docker block stays intact. */
export function kubectlContextStartup(enabled: string, executable: string): string {
  return String.raw`# >>> hugr-lean Kubernetes context >>>
case $- in
  *i*)
    if [ -z "${dollar}{_hugr_lean_kubectl_hook-}" ] && [ -z "${dollar}{HUGR_LEAN_KUBECTL_CONTEXT+x}" ]; then
      function _hugr_lean_kubectl_clear() {
        case "${dollar}{HUGR_LEAN_KUBECTL_CONTEXT-}" in "v1:$$:"*) unset HUGR_LEAN_KUBECTL_CONTEXT 2>/dev/null || : ;; esac
        return 0
      }
      function _hugr_lean_native_clear() {
        _hugr_lean_docker_clear
        _hugr_lean_kubectl_clear
        return 0
      }
      function _hugr_lean_kubectl_begin() {
        case "$1" in kubectl' '*) ;; *) return 0 ;; esac
        if [ "${dollar}{#1}" -gt 4096 ]; then return 0; fi
        # No evaluation: quotes are validated again against the actual argv.
        case "$1" in *[!a-zA-Z0-9_./:=,\ \'\"-]*) return 0 ;; esac
        if [ -f ${quote(enabled)} ] && ! typeset -p HUGR_LEAN_KUBECTL_CONTEXT >/dev/null 2>&1 &&
           ! alias kubectl >/dev/null 2>&1 && ! typeset -f kubectl >/dev/null 2>&1 &&
           [ "$(command -v kubectl)" -ef ${quote(executable)} ]; then
          export HUGR_LEAN_KUBECTL_CONTEXT="v1:$$:$1"
        fi
        return 0
      }
      if [ "${dollar}{_hugr_lean_docker_hook-}" = zsh ] &&
         [ "${dollar}{preexec_functions[-1]-}" = _hugr_lean_docker_zsh_before ] &&
         [ "${dollar}{precmd_functions[1]-}" = _hugr_lean_docker_clear ]; then
        function _hugr_lean_native_zsh_before() {
          _hugr_lean_native_clear
          case "$(trap)" in *DEBUG*) return 0 ;; esac
          if [ "${dollar}{preexec_functions[-1]-}" = _hugr_lean_native_zsh_before ] &&
             [ "${dollar}{precmd_functions[1]-}" = _hugr_lean_native_clear ] &&
             ! typeset -f precmd >/dev/null 2>&1 && ! typeset -f TRAPDEBUG >/dev/null 2>&1; then
            _hugr_lean_docker_begin "$1"
            _hugr_lean_kubectl_begin "$1"
          fi
          return 0
        }
        preexec_functions[-1]=_hugr_lean_native_zsh_before
        precmd_functions[1]=_hugr_lean_native_clear
        _hugr_lean_kubectl_hook=zsh
      elif [ "${dollar}{_hugr_lean_docker_hook-}" = bash ] &&
           [ "$(trap -p DEBUG)" = ${quote('trap -- \'_hugr_lean_docker_bash_debug "$BASH_COMMAND"\' DEBUG')} ]; then
        function _hugr_lean_native_bash_debug() {
          _hugr_lean_kubectl_clear
          case "$1" in kubectl' '*) ;; *) _hugr_lean_docker_bash_debug "$1"; return 0 ;; esac
          _hugr_lean_docker_clear
          if [ "${dollar}{_hugr_lean_docker_armed-}" != 1 ]; then return 0; fi
          _hugr_lean_docker_armed=0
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
          if [ "$1" = "$lean_line" ]; then _hugr_lean_kubectl_begin "$1"; fi
          return 0
        }
        trap '_hugr_lean_native_bash_debug "$BASH_COMMAND"' DEBUG
        _hugr_lean_kubectl_hook=bash
      fi
    fi
    ;;
esac
# <<< hugr-lean Kubernetes context <<<
`;
}
