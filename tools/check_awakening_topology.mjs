// Local-only metadata checklist; do not commit a filled configuration file.
import {readFile} from 'node:fs/promises';
import {inspectReleaseTopology} from '../cloud/awakening-candidate/release-topology.mjs';
let result;
try {if(process.argv.length!==3)throw Error();result=inspectReleaseTopology(JSON.parse(await readFile(process.argv[2],'utf8')));}
catch{result={status:'blocked',issues:['missing-or-invalid-local-metadata-file'],liveIsolationVerified:false,authorizationGranted:false};}
console.log(JSON.stringify(result,null,2));if(result.status==='blocked')process.exitCode=1;
