import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import ts from "typescript";
const walk = directory => fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry => entry.isDirectory() ? walk(path.join(directory,entry.name)) : [path.join(directory,entry.name)]);
function findings(file, source) {
  const ast = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX), result = [];
  const tag = node => node.openingElement.tagName.getText(ast);
  const has = (node,name) => node.openingElement.attributes.properties.some(attribute => ts.isJsxAttribute(attribute) && attribute.name.getText(ast) === name);
  function visit(node) {
    if (ts.isJsxElement(node)) {
      const name = tag(node), interactive = ["a","Link","button","Button"].includes(name);
      if (interactive && !has(node,"asChild")) {
        for (const child of node.children) if (ts.isJsxElement(child) && ["a","Link","button","Button"].includes(tag(child)) && !has(child,"asChild")) result.push({ kind: "nested-interactive", line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1 });
      }
      if (["button","Button"].includes(name) && !["aria-label","aria-labelledby","title","id"].some(attribute=>has(node,attribute))) {
        const content = node.children.filter(child=>!ts.isJsxText(child)||child.getText(ast).trim());
        if (content.length && content.every(child=>ts.isJsxSelfClosingElement(child))) result.push({ kind: "icon-button-name", line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1, icons:content.map(child=>child.tagName.getText(ast)) });
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(ast);return result;
}
const pages = walk("src/app").filter(file=>file.endsWith("/page.tsx")).map(file=>{
  const route = file.replace(/^src\/app/,"").replace(/\/\([^/]+\)/g,"").replace(/\/page\.tsx$/,"") || "/";
  const source = fs.readFileSync(file,"utf8");
  const group = route.startsWith("/admin") ? "admin" : route.startsWith("/dashboard") ? "customer" : /^\/(?:login|register|forgot-password|reset-password|auth)(?:\/|$)/.test(route) ? "auth" : /^\/(?:checkout|track|receipt|reseller)(?:\/|$)/.test(route) ? "commerce" : /^\/(?:privacy|terms)$/.test(route) ? "legal" : route==="/"||route==="/support" ? "brand" : /^\/(?:about|faq|careers|press|blog)(?:\/|$)/.test(route) ? "editorial" : "service";
  return {route,file,group,dynamic:route.includes("["),redirect:/\bredirect\(/.test(source),sourceReview:"Automated JSX and route scan",staticFindings:findings(file,source),sourceHash:crypto.createHash("sha256").update(source).digest("hex"),visualReview:["admin","customer"].includes(group)?"Requires staging account":route.includes("[")?"Requires representative content or order":"Pending browser review",designScore:null};
}).sort((a,b)=>a.route.localeCompare(b.route));
fs.mkdirSync("design-review",{recursive:true});fs.writeFileSync("design-review/page-inventory.json",JSON.stringify({generatedAt:new Date().toISOString(),pageCount:pages.length,pages},null,2));
console.log(`Inventoried ${pages.length} page files: ${JSON.stringify(pages.reduce((counts,page)=>({...counts,[page.group]:(counts[page.group]||0)+1}),{}))}`);
