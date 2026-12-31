import { subscribe } from "node:diagnostics_channel";
import { closeSync, fsyncSync, openSync, renameSync, writeSync } from "node:fs";
import path from "node:path";


export function getRandomNumber():number {
  return Math.floor(Math.random() * 100)
}

export function atomicFileOverwriting(filePath: string, contents: string){
  const tempPath = `${filePath}.tmp`;
      const fd = openSync(tempPath, "w");
      try{
        writeSync(fd, contents);
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
      renameSync(tempPath, filePath);
}
