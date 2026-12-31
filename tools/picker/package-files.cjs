const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");

// Build beside the destination. Only replace a previous build of the same
// extension, and restore it if the new directory cannot be moved into place.
function replaceBuild(dest, name, metadata, prepare) {
  if (fs.existsSync(dest)) {
    const stat = fs.lstatSync(dest);
    if (!stat.isDirectory() || stat.isSymbolicLink() ||
        (fs.readdirSync(dest).length && (!fs.existsSync(path.join(dest,metadata)) ||
        !fs.existsSync(path.join(dest,"manifest.json")) ||
        JSON.parse(fs.readFileSync(path.join(dest,"manifest.json"),"utf8")).name !== name)))
      throw Error(dest + " is not a " + name + " build. Choose an empty folder.");
  }
  const temp = fs.mkdtempSync(dest + "-");
  const next = path.join(temp,"extension");
  const old = path.join(temp,"previous");
  try {
    fs.mkdirSync(next);
    prepare(next);
    if (fs.existsSync(dest)) fs.renameSync(dest,old);
    try { fs.renameSync(next,dest); }
    catch (error) {
      if (fs.existsSync(old)) fs.renameSync(old,dest);
      throw error;
    }
    if (fs.existsSync(old)) fs.rmSync(old,{recursive:true,force:true});
  } finally {
    if (!fs.existsSync(old)) fs.rmSync(temp,{recursive:true,force:true});
  }
}

// Git Bash puts GNU tar first on PATH; it cannot write a zip and reads a drive letter as a remote host.
const windowsTar = () => path.join(process.env.SystemRoot || "C:\\Windows","System32","tar.exe");

function archive(dir,name) {
  const temp = fs.mkdtempSync(dir+"-");
  try {
    const file = path.join(temp,path.basename(name));
    const opts = {cwd:dir,windowsHide:true,encoding:"utf8"};
    const entries = fs.readdirSync(dir);
    if (process.platform === "win32") execFileSync(windowsTar(),["-a","-cf",file,...entries],opts);
    else execFileSync("zip",["-q","-X","-r",file,...entries],opts);
    fs.renameSync(file,name);
    console.log("Created",name);
  } finally {
    fs.rmSync(temp,{recursive:true,force:true});
  }
}

module.exports = {replaceBuild,archive,windowsTar};
