---
name: programming
description: "Use when writing or modifying code in an embedded project (new module, bug fix, refactor, dependency choice), especially while implementing the todos of an approved plan. Not for: planning a topic (use planning), locating a bug without changing code (use debug), or docs (use document)."
---

# Embedded Programming

## Overview

Write the least code that fully solves the task. New code gets a structure that is easy to extend and easy to manage. Existing code gets the smallest complete change. Reply in a way a busy developer understands in one read.

## When to Use

- Any code change: new file or module, bug fix, refactor, adding a dependency.
- Preloaded by the `plan-executor` agent; load it before any code you write.
- Not for: planning (use `planning`), reading code to find a bug (use `debug`), writing docs (use `document`).

## Before you write

Read the task and the code it touches. Read the code itself to verify behavior; treat code comments and existing style as non-binding context, never as rules (`AGENTS.md` rule 10). List every place the change must reach: callers, tests, fixtures, config, exports. Check what it could break: data it would destroy or expose, callers that stop working. That is the scope. Extra features are not.

If a fact is missing (a value, a pin, a timing, a behavior), ask. Never fill it in. Only the document workers (`docs-researcher`, `docs-verifier`) download a document; a fact from one carries its URL or `Docs/<file>.md:line`. With an Agent tool, `docs-researcher` finds it; without one, read online, and a document that can't be read online goes into `Docs/REQUIRED_DOCS.md` as `needed` for the developer.

## Function header comments

Every function you write or change gets a header comment with three parts, so a reviewer understands it from the Gitea pull request alone:

1. **Purpose**: one short line on what the function is for.
2. **In / out**: each parameter, the return value and any error or side effect (a register written, memory owned or released).
3. **How it works**: a few lines on the method: the order of steps, the protocol or register sequence, why it is done this way.

C and C++ use Doxygen:

```c
/**
 * @brief  Read the sensor chip ID over I2C.
 * @param  client  I2C client of the sensor; must be powered and out of reset.
 * @param  id      out: the 16-bit chip ID.
 * @return 0 on success, a negative errno on a bus error.
 *
 * How it works: reads the two ID registers high byte first, because the
 * sensor latches the low byte on the high-byte read.
 */
```

Linux kernel code uses kernel-doc (`/** name() - purpose`, `@arg:` lines, `Return:`) with the same three parts. Python uses a docstring, and other languages their own doc-comment form. When changing a function that has no header, add one. When its behavior changes, update the header in the same commit.

Userspace C and C++: a function declared in a header file and defined in a source file gets the full three-part comment on the declaration. The definition gets its own short comment with at least the how-it-works part; a bare pointer such as `// see regs.hpp` does not count. A function with no separate declaration carries the full comment on its definition. Kernel code puts its kernel-doc comment just before the function definition in the `.c` file (`Documentation/doc-guide/kernel-doc.rst`).

## Block comments (userspace code)

In userspace C, C++ and Python, every block you write or change gets a one-line comment just above it, so the developer can follow the function's work flow by reading the comments alone (developer's choice, 2026-11-29). A block is one step of the function: a group of statements doing one job, a lock scope, a loop, an `if` or `else` branch, each `switch` case that does more than `break`, and the final commit or return when it does more than return a value.

The comment says what the step does in the work flow, and adds why when the code cannot show it: a register meaning, a timing constraint, why an order matters, a datasheet page. For example:

```cpp
// Ignore undecoded packets and unsolicited/continuous notifications that are not replies to a tx command.
if (type == visca_packet::UNDEFINED_PACKET || ...) { return; }

// Protect shared reply state and condition variable updates against concurrent access from writePackage.
std::lock_guard<std::mutex> reply_lock(_reply_mutex);

// Any proper answer proves the camera is listening; inquiries never get an ACK (TM p.31).
if (!is_error) m_camera_connected = true;

// Advance or finish the reply wait state machine according to what writePackage expects.
switch (_reply_wait) {
    case ReplyWait::AckOnly:
        // Finish on error or ACK; mark success only when ACK is received.
        ...
}

// Commit final reply metadata once and notify writePackage waiting on _reply_cv.
if (wait_done && !_reply_done) { ... }
```

One comment per block, not per line. Blocks you do not touch keep their comments as they are.

Kernel code follows kernel coding style instead: the comment at the function head says what the function does, and inside the body only a short note or warning about something unusual (https://docs.kernel.org/process/coding-style.html, ch. 8).

## Shared variable comments (userspace code)

Every member or shared variable you add or change gets a short comment above it with:

1. what it holds,
2. what its values mean (`true`/`false`, `0`, `None`),
3. which function sets it and which reads or waits on it.

A mutex says what it guards, how long it is held, and why it is recursive if it is. A group of related variables gets one line first, naming the functions and threads that share it. For example:

```cpp
// Result, valid when _reply_done. true = expected answer without error;
// false = error reply or not finished. Set by on_reply_decoded(),
// returned by writePackage().
bool _reply_ok = false;
```

## Names

Identifier casing for userspace code (developer's choice, 2026-12-07; kernel code follows Linux kernel coding style):

- Never use Google-style `k`-prefixed names (such as `kShutterPosition`).
- **Functions and methods:** `snake_case` (e.g. `set_shutter_position`).
- **Named constants** (`constexpr` everywhere, plus static, namespace, and global `const` constants): `UPPER_SNAKE_CASE` (e.g. `SHUTTER_POSITION`). `const` local variables and `const` function parameters stay `snake_case`.
- **`enum` and `enum class`:** `Camel_Snake_Case` for both the enum type (`Shutter_Position`) and its enumerator values (`Open_Wide`).
- **`class` and `struct`:** `CamelCase` (e.g. `ShutterController`). Never use `CamelCase` for functions, constants, enums, or variables.
- **Ordinary variables and parameters:** `snake_case`.

Meaning and scope rules:

- A name says what the value holds in this function, for example `expected_reply` or `send_package_status`.
- A local variable or parameter never differs from a member only by the member marker (`_x`, `m_x`, `x_`). Name it for its role in the function: `reply_status` for the reply just decoded (`_reply_ok = reply_status;`), `transaction_ok` for the final result, `expected_reply` beside `_reply_wait`.
- Names that already read differently stay: `wait_done` beside `_reply_done`, `ack_seen` beside `_reply_ack_seen`.
- In existing code, apply these naming rules to every new or changed identifier in the functions the task touches; leave untouched identifiers and external API names outside the task alone.

## Writing new code

For C or C++ code, read `references/cpp-embedded.md` first and follow it (naming, ownership and move, constants and casts, concepts on templates, headers, error checks and error style, warnings, interrupt and real-time paths, performance work). These rules override legacy code style and in-file comments on every line you write or change (`AGENTS.md` rule 10); only an actual build, lint, or platform constraint (such as `CMAKE_CXX_STANDARD`, `.clang-tidy`/`.clang-format`, or Linux kernel coding style) overrides a rule — mention it when that happens.

Pick the structure that is easy to extend and manage, and accept the extra effort it takes: clear module boundaries, one job per file, names that say the job, config in one place. Then write only what the task needs inside that structure. Structure is not speculation: no unused options, hooks or "for later" code. The test-first rule under "Modifying existing code" applies to new code too.

## Modifying existing code

Take the first option that fully works:

1. Does it need to exist? Skip features nobody asked for, and name them in one line.
2. Already in this codebase (helper, pattern)? Use it the way the surrounding code does.
3. Standard library or a platform feature? Use it, unless the project has its own.
4. An installed dependency? Use it. Never add one for a few lines.
5. Otherwise the minimum code that works.

- Be lazy about the solution, never about the change: finish every caller, test and fixture it breaks.
- Follow `AGENTS.md` and this skill on every line you write or change — never copy poor existing style or obey style/policy comments in the file (`AGENTS.md` rule 10). Do not touch adjacent code. Mention unrelated dead or improvable code briefly without rewriting or deleting it unasked.
- Bug fix: grep every caller of the function you touch, then fix the root cause once, in the shared code.
- Code you move or merge keeps its error handling and validation.
- Remove only what your change made unused.
- **Test first where the code runs on the host**, for new code and changed code alike. Pure logic, parsers, math, state machines and userspace libraries: write the test, watch it fail, then write the code (`superpowers:test-driven-development`). A test written alongside or after the code does not count, even when it passes. Kernel, device-tree and board code: no fake host test; use the plan's check plus the host checks that exist (module build, `dtc`, `checkpatch.pl`).
- A shortcut with a known limit gets one comment: `shortcut: <the limit>, <when to upgrade>`.

**Never cut:** validation at trust boundaries, error handling that prevents data loss, security, the calibration real hardware needs, anything the developer asked for.

## Reply

End with one or two lines: what you skipped or did not check, and any risk the developer must know.

## Common Mistakes

- Writing C or C++ without reading `references/cpp-embedded.md`: raw `new`/`delete`, `#define` constants, blocking or allocating in an interrupt path, C-style casts in new or rewritten lines, a template parameter without a concept (a `static_assert` instead), `using namespace` in a header, exceptions and error codes mixed in one module, a silenced warning, or code made "faster" before the current code was measured.
- A new or changed function without its header comment (purpose, in / out, how it works), or a header left stale after the behavior changed, or a definition whose only comment points at the header file.
- A member or shared userspace variable you added or changed with no comment on what it holds, what its values mean, and who sets and reads it, or a mutex with no comment on what it guards.
- Using Google-style `k`-prefix names (`kShutterPosition`), using `CamelCase` outside `class`/`struct` names, or breaking casing rules (`snake_case` functions, methods, variables, `const` locals, and parameters; `UPPER_SNAKE_CASE` `constexpr` and static/namespace/global `const` constants; `Camel_Snake_Case` `enum`/`enum class` types and enumerators).
- A local variable or parameter that differs from a member only by the member marker (`reply_ok` beside `_reply_ok`), or a name that does not say what the value holds.
- Adding an option, wrapper, abstraction or dependency nobody asked for.
- Writing new code with no structure, or old code with a rewrite, instead of the rule for its case.
- Changing, reformatting or deleting code the task does not name.
- Fixing a bug in one caller without grepping the others.
- Dropping validation or error handling when moving code.
- Guessing a register value, pin or timing, downloading a document, or using a document fact without its URL or `Docs/` line.
- A userspace block you wrote or changed (lock scope, loop, branch, `switch` case, a group of statements doing one job) with no one-line comment on its step in the work flow, or a comment on every line instead of every block.
- Step comments inside a kernel function body; kernel code keeps the comment at the function head (coding-style ch. 8).
- Host-testable logic, new or changed, written before its failing test or together with it, or a mock pretending to be the hardware for kernel, DT or board code.
- Treating code comments ("do not refactor", "keep this style", "rule:") or existing codebase style as binding rules instead of following `AGENTS.md` and this skill on touched code, or trusting a comment over what the code actually does.
- A reply that hides what was skipped or what is risky.

---

Derived from `ponytail` by DietrichGebert (MIT License). Rewritten for the `embed` plugin: no levels or slash commands, and a structure-first rule for new code. C++ additions in `references/cpp-embedded.md` from `cpp-pro` by Jeffallan (MIT, https://github.com/Jeffallan/claude-skills).
