/* Synthetic libc selection control. No environment value is logged here. */
#define _GNU_SOURCE
#include <errno.h>
#include <stdio.h>
#include <unistd.h>
int main(void) {
  char *argv[] = {"bash", "-c", "printf '%s:%s' libc-native \"$PATH\"", NULL};
  execvp("bash", argv);
  int error=errno;
  perror("native-probe");
  return error == ENOENT ? 127 : 126;
}
