
import { SmartBuffer } from "smart-buffer";
import { CMD, CMDIndicator, MSG_END, MSG_START } from "./constants";
import { Package } from "./package";
import { Okotemp } from "./oekotemp";


/*
console.log("SmartBufferTest from TypeScript");

let b = new SmartBuffer();
b.writeUInt16LE(100);
b.writeUInt16LE(100);
b.writeUInt32LE(100);
let buffer = b.toBuffer();

console.log("buffer:", buffer);


let pack = new SmartBuffer();
pack.writeBuffer(MSG_START);
pack.writeUInt8(CMDIndicator.CmdReq)
pack.writeUInt8(CMD.DataOekotemp)
pack.writeBuffer(MSG_END); 

console.log("package:", pack.toBuffer());

let p1 = Package.requestToken();
console.log("request data:", p1.toBuffer());
*/

const okt = new Okotemp("/dev/ttyOkotemp", 19200);

const pak = okt.requestData();
pak.then(async p => {
        for (let i = 0; i < 10; i++) {
            p = await okt.requestData();
            console.log(p.data);
            console.log(p.toPayload());
        }
    })
    .catch(err => console.error(err))
    .finally(() => okt.close());
