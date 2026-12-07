/* SPDX-License-Identifier: MIT
 * Qualification-only instrumentation included in pinned upstream strace.c.
 * No tracee buffers, PEEK values, environment values or addresses are logged.
 * The wrapped requests, results and errno are passed through unchanged.
 */
#include "lean_proof_build.h"

struct lean_task {
	int pid;
	unsigned long long generation, wait, active;
};
static struct lean_task *lean_tasks;
static size_t lean_count;
static int lean_fd = -1, lean_owner;
static unsigned long long lean_seq, lean_proof_last_wait;

static struct lean_task *
lean_task(int pid)
{
	for (size_t i = 0; i < lean_count; ++i)
		if (lean_tasks[i].pid == pid)
			return &lean_tasks[i];
	if (lean_count >= 131072)
		_exit(125);
	lean_tasks = xreallocarray(lean_tasks, lean_count + 1, sizeof(*lean_tasks));
	lean_tasks[lean_count] = (struct lean_task) { .pid = pid };
	return &lean_tasks[lean_count++];
}

static bool
lean_enabled(void)
{
	return lean_fd >= 0 && getpid() == lean_owner;
}

static void
lean_line(const char *kind, int pid, const char *fields, bool durable)
{
	int saved = errno;
	if (!lean_enabled()) {
		errno = saved;
		return;
	}
	struct lean_task *task = lean_task(pid);
	char line[1024];
	int n = snprintf(line, sizeof(line),
		"{\"seq\":%llu,\"kind\":\"%s\",\"pid\":%d,\"generation\":%llu,"
		"\"activeWait\":%llu,\"lastWait\":%llu%s}\n",
		++lean_seq, kind, pid, task->generation, task->active, task->wait, fields);
	if (n < 0 || (size_t) n >= sizeof(line))
		_exit(125);
	for (int done = 0; done < n;) {
		ssize_t rc = write(lean_fd, line + done, n - done);
		if (rc < 0 && errno == EINTR)
			continue;
		if (rc <= 0)
			_exit(125);
		done += rc;
	}
	if (durable && fsync(lean_fd))
		_exit(125);
	errno = saved;
}

static void
lean_proof_init(void)
{
	const char *path = getenv("LEAN_STRACE_PROOF_PATH");
	const char *id = getenv("LEAN_STRACE_PROOF_ID");
	if (!path && !id)
		return;
	if (!path || !id || strlen(id) != 64 || strspn(id, "0123456789abcdef") != 64)
		_exit(125);
	lean_owner = getpid();
	lean_fd = open(path, O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600);
	if (lean_fd < 0)
		_exit(125);
	char fields[512];
	snprintf(fields, sizeof(fields),
		",\"schema\":\"hugr-lean/strace-observer/1\",\"captureId\":\"%s\","
		"\"buildId\":\"%s\",\"owner\":%d", id, LEAN_PROOF_BUILD_ID, lean_owner);
	lean_line("header", 0, fields, true);
	unsetenv("LEAN_STRACE_PROOF_PATH");
	unsetenv("LEAN_STRACE_PROOF_ID");
}

static void
lean_proof_life(const char *kind, int pid)
{
	int saved = errno;
	if (!lean_enabled()) {
		errno = saved;
		return;
	}
	struct lean_task *task = lean_task(pid);
	if (!strcmp(kind, "alloc")) {
		task->generation = lean_seq + 1;
		task->active = 0;
	}
	lean_line(kind, pid, "", !strcmp(kind, "drop"));
	if (!strcmp(kind, "drop"))
		task->generation = task->active = 0;
	errno = saved;
}

static void
lean_status(int pid, int *seccomp, int *tgid)
{
	*seccomp = *tgid = -1;
	char path[64], buffer[16384];
	snprintf(path, sizeof(path), "/proc/%d/status", pid);
	int fd = open(path, O_RDONLY | O_CLOEXEC);
	if (fd < 0)
		return;
	ssize_t n = read(fd, buffer, sizeof(buffer) - 1);
	close(fd);
	if (n <= 0)
		return;
	buffer[n] = 0;
	char *s = strstr(buffer, "\nSeccomp:");
	if (s) sscanf(s, "\nSeccomp:%d", seccomp);
	s = strstr(buffer, "\nTgid:");
	if (s) sscanf(s, "\nTgid:%d", tgid);
}

static void
lean_ptrace_receipt(const char *kind, unsigned int request, int pid, void *addr, void *data,
		    long rc, int saved)
{
	if (lean_enabled()) {
		char fields[512];
		/* A successful PEEK return is tracee memory, never a public receipt. */
		bool peek = request == PTRACE_PEEKTEXT || request == PTRACE_PEEKDATA
			|| request == PTRACE_PEEKUSER;
		long visible = peek ? (rc < 0 && saved ? -1 : 0) : rc;
		int n = snprintf(fields, sizeof(fields),
			",\"request\":%u,\"result\":%ld,\"error\":%d",
			request, visible, rc < 0 ? saved : 0);
		if (request == PTRACE_CONT || request == PTRACE_SYSCALL || request == PTRACE_DETACH
		    || request == PTRACE_SINGLESTEP || request == PTRACE_SYSEMU
		    || request == PTRACE_SYSEMU_SINGLESTEP || request == PTRACE_LISTEN)
			n += snprintf(fields + n, sizeof(fields) - n, ",\"signal\":%llu",
				(unsigned long long) (uintptr_t) data);
		if (request == PTRACE_GET_SYSCALL_INFO) {
			/* Only bytes actually returned by this real request enter the zeroed
			 * shadow. A cached op/number can never acquire a fresh receipt. */
			struct_ptrace_syscall_info info = { 0 };
			size_t available = rc > 0 ? MIN((size_t) rc, (size_t) (uintptr_t) addr) : 0;
			available = MIN(available, sizeof(info));
			if (available) memcpy(&info, data, available);
			int seccomp, tgid;
			lean_status(pid, &seccomp, &tgid);
			n += snprintf(fields + n, sizeof(fields) - n,
				",\"bytes\":%zu,\"op\":%u,\"arch\":%u,\"seccomp\":%d,\"tgid\":%d",
				available, available ? info.op : 255, info.arch, seccomp, tgid);
			if (available >= 80 && info.op == PTRACE_SYSCALL_INFO_ENTRY)
				n += snprintf(fields + n, sizeof(fields) - n, ",\"nr\":%llu",
					(unsigned long long) info.entry.nr);
			if (available >= 33 && info.op == PTRACE_SYSCALL_INFO_EXIT)
				snprintf(fields + n, sizeof(fields) - n, ",\"rval\":%lld,\"isError\":%u",
					(long long) info.exit.rval, info.exit.is_error);
		}
		lean_line(kind, pid, fields, false);
	}
	errno = saved;
}

long
lean_proof_ptrace(unsigned int request, int pid, void *addr, void *data)
{
	/* Parenthesized libc symbol bypasses the ptrace.h function-like macro. */
	long rc = (ptrace)(request, pid, addr, data);
	lean_ptrace_receipt("ptrace", request, pid, addr, data, rc, errno);
	return rc;
}

static pid_t
lean_wait_result(pid_t result, int *status, int options, int saved)
{
	if (lean_enabled()) {
		char fields[192];
		int pid = result > 0 ? result : 0;
		if (pid) lean_task(pid)->wait = lean_seq + 1;
		snprintf(fields, sizeof(fields), ",\"result\":%d,\"status\":%d,\"options\":%d,\"error\":%d",
			result, result > 0 && status ? *status : -1, options, result < 0 ? saved : 0);
		lean_line("wait", pid, fields, result > 0 && status && !WIFSTOPPED(*status));
		lean_proof_last_wait = lean_seq;
	}
	errno = saved;
	return result;
}

static pid_t
lean_proof_wait4(pid_t pid, int *status, int options, struct rusage *usage)
{
	pid_t result = (wait4)(pid, status, options, usage);
	return lean_wait_result(result, status, options, errno);
}

static pid_t
lean_proof_waitpid(pid_t pid, int *status, int options)
{
	pid_t result = (waitpid)(pid, status, options);
	return lean_wait_result(result, status, options, errno);
}

static void
lean_proof_dispatch(struct tcb *tcp, int status, unsigned int event, unsigned long long wait)
{
	int saved = errno;
	if (!lean_enabled()) { errno = saved; return; }
	lean_task(tcp->pid)->active = wait;
	char fields[192];
	snprintf(fields, sizeof(fields), ",\"status\":%d,\"event\":%u,\"wait\":%llu,\"entering\":%d",
		status, event, wait, entering(tcp));
	lean_line("dispatch", tcp->pid, fields, false);
	if (event == TE_SYSCALL_STOP && status == ((SIGTRAP | 0x80) << 8 | 0x7f)) {
		/* Observe EVERY syscall-stop, including exits upstream filters out.
		 * This private zeroed buffer never populates upstream's cached data. */
		struct_ptrace_syscall_info info = { 0 };
		long rc = (ptrace)(PTRACE_GET_SYSCALL_INFO, tcp->pid, (void *) sizeof(info), &info);
		lean_ptrace_receipt("probe", PTRACE_GET_SYSCALL_INFO, tcp->pid,
			(void *) sizeof(info), &info, rc, errno);
	}
	errno = saved;
}

void
lean_proof_unavailable(struct tcb *tcp, int result)
{
	int saved = errno;
	if (!lean_enabled()) { errno = saved; return; }
	char fields[192];
	snprintf(fields, sizeof(fields), ",\"offset\":%lld,\"result\":%d,\"unknown\":%d",
		(long long) ftello(tcp->outf), result, tcp->s_ent == NULL);
	lean_line("unavailable", tcp->pid, fields, true);
	errno = saved;
}

#define wait4 lean_proof_wait4
#define waitpid lean_proof_waitpid
