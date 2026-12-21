#!/bin/bash
# Suite de regresión única de LYCAN QUANTUM.
# Uso: ./run_suite.sh <archivo.html>   (por ejemplo ./run_suite.sh v6110.html)
TARGET="$1"
[ -z "$TARGET" ] && { echo "Indica el archivo HTML a probar"; exit 2; }
[ -f "$TARGET" ] || { echo "No existe $TARGET"; exit 2; }
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
TESTS="t690 t6100 t630e t620e t640b t650c t60e t604e pcall"
pass=0; fail=0; report=""
for t in $TESTS; do
  src="$t.js"
  [ -f "$src" ] || { report="$report\n  $t: NO ENCONTRADA"; fail=$((fail+1)); continue; }
  run="./_run_$t.js"
  sed -E "s#/home/claude/w2/v[0-9]+\.html#/home/claude/w2/$TARGET#g" "$src" > "$run"
  out=$(timeout 240 node "$run" 2>&1)
  rm -f "$run"
  n=$(printf '%s\n' "$out" | sed -n -E 's/^(FALLOS|errores) ([0-9]+).*/\2/p' | tail -1)
  if [ -z "$n" ]; then
    report="$report\n  $t: ERROR (sin resultado)"; fail=$((fail+1))
    printf '%s\n' "$out" | grep -E "FAIL|Error" | head -3 | sed 's/^/     /' >&2
  elif [ "$n" = "0" ]; then
    report="$report\n  $t: OK"; pass=$((pass+1))
  else
    report="$report\n  $t: $n problema(s)"; fail=$((fail+1))
    printf '%s\n' "$out" | grep FAIL | sed 's/^/     /' >&2
  fi
done
echo -e "Suite sobre $TARGET:$report"
echo "Resumen: $pass ok · $fail con problemas"
[ "$fail" = "0" ]
