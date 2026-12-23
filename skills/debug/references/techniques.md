# Narrowing-Down Techniques

Detail for *Get the evidence* in `SKILL.md` Stage 2 and the **How to check** field of a point in Stage 3. Claude runs these checks itself when the failing code runs on this PC, or on the board when the developer allows access (Hard Rule 9). Otherwise the developer runs them: hand over the commands, script or test code ready to copy, and say in plain words what each result means. Test code goes in `/tmp/embed-debug-<slug>/`, never in the project, and never holds the fix (Hard Rule 1). Pick the check that fits the point, not all of them.

## Elimination Checklist

Turn the suspected causes into a short list of yes/no checks, ordered cheapest-to-check first. For each item, state what result confirms it and what result rules it out. Example shape:

1. Is the driver even probing? (look in `dmesg` for the probe log line)
2. Is the IRQ firing? (compare the `/proc/interrupts` count before and after triggering)
3. Is the DMA buffer correctly mapped? (check the mapping falls inside the device's addressable range)

Stop at the first confirmed item. That is the lead to chase; the rest of the list doesn't need checking.

## `git bisect`

Use when the bug is a regression (it used to work). Needs a known-good and known-bad commit/tag. It checks out other commits, so it never runs in the developer's working tree: Claude runs it in a clone under `/tmp/embed-debug-<slug>/` when the code runs on this PC; for a board bug the developer runs it:

```sh
git bisect start
git bisect bad                  # current commit is broken
git bisect good v2023.04         # last known-good tag/commit
# git bisect checks out a midpoint; the developer builds/flashes/tests it, then:
git bisect good   # or: git bisect bad
# repeat until git bisect reports the first bad commit
git bisect reset
```

`git bisect run <script>` only makes sense when a commit can be tested without a person (it runs on this PC, or boots under QEMU). Claude may write that script. Otherwise it stays a manual loop.

## Standalone Program

Fits when the suspected point is in portable logic (parsing, a state machine, buffer math) rather than something inherently target-specific (a register access, a DMA path, an interrupt handler).

Claude writes and runs it on this PC. Say:
- which function or logic was pulled out
- which inputs reproduce the failure
- which result shows the bug

Build it on the host and run it under:
- **AddressSanitizer / UndefinedBehaviorSanitizer** (`-fsanitize=address,undefined`): catches buffer overflows, use-after-free and UB.
- **Valgrind**: no rebuild needed, but slower.

Not applicable when the bug depends on real timing, hardware state, or peripheral behavior that can't be faithfully modeled off-target.

## `creduce`

Fits once there is a standalone C/C++ repro that's too large to reason about. `creduce` needs an *interestingness test*, a script that exits `0` exactly when the bug is still present. It must check the exact compiler/sanitizer error or assertion text, not just "it fails". A test that's too loose (matches unrelated failures) reduces to the wrong thing. Shape of the test:

```sh
#!/bin/sh
# interesting.sh
cc -fsanitize=address,undefined -o /tmp/repro repro.c 2>/tmp/err || exit 1
/tmp/repro >/tmp/out 2>>/tmp/err
grep -q "the specific assertion/sanitizer error" /tmp/err
```

```sh
creduce interesting.sh repro.c
```
