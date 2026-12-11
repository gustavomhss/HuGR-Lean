/** Restore exact retained public RawStore records after Git/ZIP transport. No inference. */
import {readFile,mkdir,writeFile,chmod} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const [sourceRoot,destinationRoot]=process.argv.slice(2);
if(!sourceRoot||!destinationRoot)throw new Error('Usage: node setup-recovery.mjs SOURCE_ROOT DESTINATION_ROOT');
const manifest=JSON.parse(await readFile(resolve(sourceRoot,'recovery-manifest.json'),'utf8'));
for(const record of manifest){
  if(!/^recovery\/[a-z0-9-]+\/[a-f0-9]{32}\.json$/.test(record.path))throw new Error('Invalid fixed record path');
  const bytes=await readFile(resolve(sourceRoot,record.path));
  if(createHash('sha256').update(bytes).digest('hex')!==record.sha256)throw new Error('Changed raw record');
  const parsed=JSON.parse(bytes);if(parsed.id!==record.rawId.split(':').at(-1)||Date.now()>=parsed.expiresAt)throw new Error('Expired or mismatched record');
  if(createHash('sha256').update(parsed.text).digest('hex')!==record.textSha256)throw new Error('Changed raw text');
  const file=resolve(destinationRoot,record.path),directory=resolve(file,'..');
  await mkdir(directory,{recursive:true,mode:0o700});await chmod(directory,0o700);
  await writeFile(file,bytes,{mode:0o600});await chmod(file,0o600);
}
console.log(JSON.stringify({records:manifest.length,source:'retained exact RawStore format v2',status:'ready'}));
