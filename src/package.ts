
import { SmartBuffer } from "smart-buffer";
import {
    CMD,
    CMDIndicator,
    ID,
    MSG_END,
    MSG_START
} from "./constants";
import assert from "node:assert/strict";


interface DataPayload {
    time: number
    outputs: boolean[] // array[16]
    temps: number[]    // array[16]
    tsoll: number[]    // array[3]
    status: number[]   // array[20]

    tvl: number
    trl: number
    dt: number
    dFL: number
    power: number
    powerDay: number
    powerTotal: number

    spezWkap: number
}


export class Package {
    sourceID: ID
    destID: ID

    cmdIndicator: CMDIndicator
    cmd: CMD
    data: Buffer | null = null


    private static generatePackage(cmdInd: CMDIndicator, cmd: CMD): Package {
        return new Package(ID.Local, ID.Remote, cmdInd, cmd);
    }

    static requestParameter(): Package {
        return this.generatePackage(CMDIndicator.CmdReq, CMD.ParamRead);
    }

    static requestData(): Package {
        return this.generatePackage(CMDIndicator.CmdReq, CMD.DataOekotemp);
    }


    static requestToken(): Package {
        return this.generatePackage(CMDIndicator.CmdReq, CMD.Token);
    }

    static offerToken(): Package {
        return this.generatePackage(CMDIndicator.Offer, CMD.Token);
    }

    static releaseToken(): Package {
        return this.generatePackage(CMDIndicator.Answer, CMD.Token);
    }


    static fromBuffer(data: Buffer): Package {
        assert(data.subarray(0, 2).equals(MSG_START), "invalid header");

        const cData = data.subarray(4, data.byteLength - 4);
        const pLength = data.readUint16BE(2);
        const checksum = data.readUint16BE(data.byteLength - 4);
        
        assert.equal(cData.byteLength, pLength, "invalid package length");
        assert.equal(calcChecksum(cData), checksum, "invalid checksum");

        const destID = data.readUint8(4) as ID;
        const srcID = data.readUint8(5) as ID;
        const cmdInd = data.readUint8(6) as CMDIndicator;
        const cmd = data.readUint8(7) as CMD;
        const _data = data.subarray(8, data.byteLength - 4);

        return new Package(srcID, destID, cmdInd, cmd, _data);
    }


    constructor(sourceID: ID, destID: ID,
                cmdIndicator: CMDIndicator, cmd: CMD,
                data: Buffer | null = null) {

        this.sourceID = sourceID;
        this.destID = destID;
        this.cmdIndicator = cmdIndicator;
        this.cmd = cmd;
        this.data = data;
    }

    toBuffer(): Buffer {
        const core = this.getCoreBuffer();

        const buf = new SmartBuffer();
        buf.writeBuffer(MSG_START);

        buf.writeUInt16BE(core.byteLength);
        buf.writeBuffer(core);
        buf.writeUInt16BE(calcChecksum(core))

        buf.writeBuffer(MSG_END);

        return buf.toBuffer();
    }

    private getCoreBuffer(): Buffer {
        const buf = new SmartBuffer();
        buf.writeUInt8(this.destID);
        buf.writeUInt8(this.sourceID);
        buf.writeUInt8(this.cmdIndicator);
        buf.writeUInt8(this.cmd);
        if (this.data != null) buf.writeBuffer(this.data);

        return buf.toBuffer();
    }

    toPayload(): DataPayload | undefined {
        if (!this.data) {
            return;
        }
        const buf = SmartBuffer.fromBuffer(this.data);

        const time = buf.readUInt16BE();
        const outputs: boolean[] = [];

        const output = buf.readInt16BE();
        for (let i = 0; i < 16; i++) {
            outputs[i] = ((output >> i) & 1) == 1;
        }

        const temps: number[] = [];
        for (let i = 0; i < 16; i++) {
            temps[i] = buf.readInt16BE() * 0.1;
        }

        const tsoll: number[] = [];
        for (let i = 0; i < 3; i++) {
            tsoll[i] = buf.readInt16BE() * 0.1;
        }

        const tvl = buf.readInt16BE() * 0.1;
        const trl = buf.readInt16BE() * 0.1;
        const dt = buf.readInt16BE() * 0.1;

        const dFL = buf.readUInt16BE() * 0.1;
        const power = buf.readUInt16BE() * 0.01;
        const powerDay = buf.readUInt16BE() * 0.1;
        const powerTotal = buf.readUInt16BE() * 0.01;

        const status: number[] = [];
        for (let i = 0; i < 20; i++) {
            status[i] = buf.readUInt16BE();
        }

        const spezWKap = buf.readUInt8() * 0.1;

        return {
            time: time,
            outputs: outputs,
            temps: temps,
            tsoll: tsoll,
            tvl: tvl,
            trl: trl,
            dt: dt,
            dFL: dFL,
            power: power,
            powerDay: powerDay,
            powerTotal: powerTotal,
            status: status,
            spezWkap: spezWKap
        };
    }
}


function calcChecksum(data: Buffer): number {
    return data.reduce((prev, curr) => prev + curr);
}
