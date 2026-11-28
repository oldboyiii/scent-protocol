// One-time codemod: makes every page talk to the wallet the visitor actually connected.
//
// Run from the `frontend` folder:   node use-connected-wallet.mjs            (changes the files)
//                                   node use-connected-wallet.mjs --dry-run  (only lists what would change)
//
// It replaces direct reads of `window.ethereum` with `getEthereum()` from "@/utils/walletProvider" and adds
// the import. It is safe to run twice: files that were already changed are skipped.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve("src");
const DRY = process.argv.includes("--dry-run");
const SKIP = [
  path.join("config", "wagmi.ts"),
  path.join("utils", "walletProvider.ts"),
  path.join("context", "WalletContext.tsx"),
  path.join("components", "WalletSync.tsx"),
];
const IMPORT_LINE = 'import { getEthereum } from "@/utils/walletProvider";';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : walk(full);
    return /\.(ts|tsx)$/.test(e.name) ? [full] : [];
  });
}

function transform(source) {
  let out = source;
  let count = 0;
  const swap = (re, replacement = "getEthereum()") => {
    out = out.replace(re, () => {
      count += 1;
      return replacement;
    });
  };

  swap(/\(window as any\)\.ethereum/g);
  swap(/\(window as unknown as \{ ethereum\??: [^}]+ \}\)\.ethereum/g);
  // `const w = window as any;` followed by w.ethereum (the same for `win`)
  for (const name of ["w", "win"]) {
    if (new RegExp(`const ${name} = window as any;?`).test(out)) swap(new RegExp(`\\b${name}\\.ethereum\\b`, "g"));
  }

  if (count > 0 && !out.includes(IMPORT_LINE)) {
    // Insert after the last import statement (multi-line imports end with `} from "...";`).
    const ends = [...out.matchAll(/^(?:import\s[^\n]*|\}\s*from\s[^\n]*)from\s+["'][^"']+["'];?[ \t]*$/gm)];
    const last = ends[ends.length - 1];
    if (last) {
      const at = last.index + last[0].length;
      out = `${out.slice(0, at)}\n${IMPORT_LINE}${out.slice(at)}`;
    } else {
      out = `${IMPORT_LINE}\n${out}`;
    }
  }
  return { out, count };
}

let changedFiles = 0;
let replacements = 0;
for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file);
  if (SKIP.includes(rel)) continue;
  const source = fs.readFileSync(file, "utf8");
  if (source.includes(IMPORT_LINE) && !/window as any\)\.ethereum|window as unknown as \{ ethereum/.test(source)) continue;
  const { out, count } = transform(source);
  if (count === 0) continue;
  changedFiles += 1;
  replacements += count;
  console.log(`${DRY ? "would change" : "changed"}  src/${rel.split(path.sep).join("/")}  (${count})`);
  if (!DRY) fs.writeFileSync(file, out);
}
console.log(`\n${DRY ? "Dry run: " : ""}${replacements} replacement(s) in ${changedFiles} file(s).`);
if (changedFiles === 0) console.log("Nothing to change. The pages already use getEthereum().");
