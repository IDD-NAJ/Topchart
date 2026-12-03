import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = process.cwd();
const walk = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)]);
const files = walk(path.join(root, "src"));
const routes = files.filter(file => /\/(?:page\.tsx|route\.ts)$/.test(file)).map(file => file.replace(path.join(root, "src/app"), "").replace(/\/(?:page\.tsx|route\.ts)$/, "").replace(/\/\([^/]+\)/g, "") || "/");
const exists = url => {
  const route = url.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  if (fs.existsSync(path.join(root, "public", route))) return true;
  if (route === "/buy-data-bundles-ghana") return true;
  return routes.some(pattern => pattern !== "/[slug]" && new RegExp("^" + pattern.replace(/\[\[\.\.\.[^\]]+\]\]/g, ".*").replace(/\[\.\.\.[^\]]+\]/g, ".+").replace(/\[[^\]]+\]/g, "[^/]+") + "$", "i").test(route));
};
const failures = [];
for (const file of files.filter(file => /\.(?:ts|tsx)$/.test(file) && !file.includes("__tests__"))) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const check = (node, value) => {
    if (value.startsWith("/") && !value.startsWith("//") && !exists(value)) failures.push(`${path.relative(root, file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${value}`);
  };
  const visit = node => {
    if (ts.isJsxAttribute(node) && node.name.getText(source) === "href" && node.initializer && ts.isStringLiteral(node.initializer)) check(node, node.initializer.text);
    if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      const call = node.expression.getText(source);
      if (call === "fetch" || /^(?:router\.(?:push|replace)|window\.location\.(?:assign|replace))$/.test(call)) check(node, node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}
if (failures.length) { console.error(failures.join("\n")); process.exitCode = 1; }
else console.log(`Checked static links and fetch targets against ${routes.length} routes: no missing routes.`);
