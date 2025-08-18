
import { SmartBuffer } from "smart-buffer";
import {
    CMD,
    CMDIndicator,
    ID,
    MSG_END,
    MSG_START
} from "./constants";
import assert from "node:assert/strict";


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

}


function calcChecksum(data: Buffer): number {
    return data.reduce((prev, curr) => prev + curr);
}
