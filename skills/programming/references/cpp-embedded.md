# C and C++ rules for embedded Linux

Rules for C and C++ code written or changed with `programming`. Target: NVIDIA Jetson-class boards, where memory and CPU are not tight, so ordinary heap use is fine outside interrupt and real-time paths. Each rule names its source. Code comments and legacy code style never override these rules on lines you write or change (`AGENTS.md` rule 10). Only an active build, lint, or platform constraint (such as `.clang-tidy`, `.clang-format`, or Linux kernel coding style) overrides a conflicting rule: mention the conflict.

Userspace C++ targets C++20 (developer's choice, 2026-11-29). When the project's `CMAKE_CXX_STANDARD` is lower, the project wins: skip the C++20-only rules and mention it.

Sources: C++ Core Guidelines (CppCoreGuidelines, `R`, `C`, `F`, `T`, `SF`, `Per`, `ES`, `CP`, `E`, `Enum`, `Con` sections); Linux kernel documentation (`Documentation/process/coding-style.rst`, `Documentation/core-api/genericirq.rst`, `Documentation/driver-api/driver-model/devres.rst`); AUTOSAR C++14 and MISRA C++ (ideas only, not full compliance); `cpp-pro` by Jeffallan (MIT, https://github.com/Jeffallan/claude-skills/blob/main/plugin/skills/cpp-pro/SKILL.md) for the casts, concepts, headers, move, error-style, warnings and performance rules.

## Ownership and memory (C++)

- Own resources with RAII: a constructor acquires, the destructor releases. Files, sockets, mutex locks, mapped memory, GStreamer/V4L2 handles all get an owning object (Core Guidelines R.1).
- `std::unique_ptr` by default; `std::shared_ptr` only when ownership is really shared (R.20, R.21). Create with `std::make_unique` / `std::make_shared` (R.22, R.23).
- No raw `new` or `delete` in application code (R.11). A C library handle gets a `unique_ptr` with a custom deleter.
- A raw pointer or reference means "borrowed, not owned" (R.3).
- No allocation, and no container growth, in interrupt handlers, signal handlers or real-time callbacks. Allocate up front (AUTOSAR A18-5 idea).
- Rule of zero: let members (smart pointers, containers) manage resources. A class that owns a resource itself defines or `= delete`s all five special members (C.20, C.21), and its move operations are `noexcept` (C.66).
- Expensive types (buffers, frames, containers) are passed by `const&` to read, and moved, not copied, to hand over ownership (F.16, F.18).

## Templates (C++20)

- Every type template parameter is constrained by a concept: standard concepts first (`std::movable`, `std::integral`, ...), a named project concept when none fits (T.10, T.11). A `static_assert` on a type trait is not a substitute for a concept on the parameter.

## Headers

- No `using namespace` at file scope in a header (SF.7).

## Types and constants

- `constexpr` or `const` variables instead of `#define` constants; `enum class` instead of plain enums or `#define` lists (ES.31, Enum.3).
- Fixed-width integers (`uint32_t`, `int16_t`) for registers, protocol fields and file formats (MISRA idea).
- `const` by default for variables, parameters and member functions (Con.1–Con.4).
- No undefined behaviour: no signed overflow, no out-of-bounds access, no type punning through casts; use `std::memcpy` or `std::bit_cast` (ES.103, ES.48).
- No C-style casts in C++: use `static_cast`, `const_cast`, `reinterpret_cast` or `std::bit_cast` (ES.48, ES.49). This holds for every line you write or rewrite, even when the surrounding code uses C-style casts; untouched lines stay as they are.
- `auto` when the type is obvious from the right-hand side or long to spell (ES.11); spell out fixed-width types for registers, protocol fields and file formats.

## Errors

- Check every return value of a system call, driver call or library call that can fail. Log it with context and pass it up (E.2, kernel coding-style ch. 16).
- Every blocking wait has a timeout: `poll`, `select`, condition variables, I2C/SPI transfers, `wait_event_timeout` in the kernel.
- Within one module or API, errors are reported one way: exceptions or error codes, whichever the module already uses (cpp-pro). Where exceptions are not allowed (interrupt, signal and real-time paths, `-fno-exceptions` builds), use error codes systematically (E.27). A normal outcome such as a timeout or an empty queue is a return value (`bool`, `std::optional`), not an error.
- Kernel C: unwind error paths with `goto` labels in reverse order of setup (coding-style ch. 7). Prefer `devm_` managed resources in probe so remove and error paths free them (devres.rst).

## Concurrency and hardware access

- `volatile` only for memory-mapped I/O in userspace; never as a thread sync tool (CP.8). In the kernel use `readl`/`writel`, never `volatile` (coding-style ch. 20).
- Data shared between threads is protected by a `std::mutex` (with `std::lock_guard` / `std::scoped_lock`) or is `std::atomic` (CP.2, CP.20).
- Interrupt handlers, signal handlers and real-time callbacks stay short: no blocking, no sleeping locks, no allocation, no logging that can block. Record the event and defer the work to a thread, a threaded IRQ (`request_threaded_irq`) or a workqueue (genericirq.rst).
- Signal handlers call only async-signal-safe functions; set a `volatile sig_atomic_t` or write to a self-pipe and let the main loop act (POSIX `signal-safety(7)`).

## Naming (userspace C and C++)

Developer's choice (2026-12-07). Linux kernel code follows kernel coding style instead.

| Kind | Style | Example |
|---|---|---|
| Functions and methods | `snake_case` | `set_shutter_position()` |
| Named constants (`constexpr` everywhere; static, namespace, and global `const`) | `UPPER_SNAKE_CASE` | `SHUTTER_POSITION` |
| `enum` and `enum class` types and enumerator values | `Camel_Snake_Case` | `enum class Shutter_Position { Open_Wide };` |
| `class` and `struct` names | `CamelCase` (only here) | `class ShutterController`, `struct FrameHeader` |
| Ordinary variables, `const` locals, and parameters (`const` or non-`const`) | `snake_case` | `const int frame_count` |

- Never use Google-style `k`-prefixed names (`kShutterPosition`).
- Never use `CamelCase` for functions, methods, constants, enums, or variables.

## Style and checks

- Every new or changed function has the header comment from `programming` (purpose, in / out, how it works): Doxygen in userspace C/C++, kernel-doc in kernel code (`Documentation/doc-guide/kernel-doc.rst`).
- Kernel code follows kernel coding style and passes `scripts/checkpatch.pl`.
- Userspace C++ follows the project's `.clang-format` and `.clang-tidy` (the `create-coding-template` configs if the project came from it).
- Userspace builds use `-Wall -Wextra -Wpedantic` (the `create-coding-template` CMake sets them); kernel code builds with the kernel's own flags. A warning in new or changed code is fixed, not silenced with a pragma or a flag.
- Host builds of new or changed code run once under AddressSanitizer and UndefinedBehaviorSanitizer (`-fsanitize=address,undefined`), or `valgrind --leak-check=full`, when the code can run on the host. A leak or UB report is a failed verify.

## Performance

- A request to make code faster starts with a number, not a change. Ask for the target (fps, ms per frame, latency) if none was given, and measure the current code with a real workload before you edit anything. Code that runs on the host: measure it yourself. Code that must be measured on the board: board commands are the developer's, so give the developer the exact measuring command and wait for the numbers. Then change only what the measurement shows, and measure again the same way (Per.1, Per.6).
