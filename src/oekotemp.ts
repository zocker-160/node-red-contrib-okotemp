import { DelimiterParser, SerialPort } from "serialport";
import { CMD, CMDIndicator, MSG_END } from "./constants";
import { Package } from "./package";
import { once } from "events";
import { AssertionError } from "assert";


export class Okotemp {
    debugMode: boolean
    retryCount: number

    serialPort: SerialPort
    parser: DelimiterParser

    status: ((msg: string) => void) | undefined
    error: ((err: string | Error) => void) | undefined

    constructor(serialPath: string, baudRate: number, 
                retryCount: number = 5, debugMode: boolean = false) {
        this.serialPort = new SerialPort({
            path: serialPath,
            baudRate: baudRate
        });
        this.parser = this.serialPort.pipe(new DelimiterParser({
            delimiter: MSG_END,
            includeDelimiter: true
        }));
        this.retryCount = retryCount;
        this.debugMode = debugMode;
    }

    setCallbacks(
            status: ((msg: string) => void),
            error: ((err: string | Error) => void)) {
        this.status = status;
        this.error = error;
    }

    // this function is not actually needed because
    // Ökotemp was lazy when implementing and answers requests
    // even if we have no handle, making the handle requerst pointless
    async requestDataWithHandle(): Promise<Package> {
        return this.requestHandle()
            .then(() => {
                this.status?.("requesting current dataset");
                return this.sendPackage(Package.requestData());
            })
            .then(() => this.waitFor(CMDIndicator.Answer, CMD.DataOekotemp))
            .finally(() => this.releaseHandle());
    }

    async requestData(): Promise<Package> {
        this.status?.("requesting current dataset");

        return this.sendPackage(Package.requestData())
            .then(() => this.waitFor(CMDIndicator.Answer, CMD.DataOekotemp))
            .catch(err => {
                if (err instanceof WrongPackage || err instanceof AssertionError) {
                    return this.requestData();
                }
                else {
                    return Promise.reject(err);
                }
            });
    }

    close() {
        this.serialPort.close();
    }

    async requestHandle(): Promise<void> {
        this.status?.("requesting handle");

        return this.waitFor(CMDIndicator.Offer, CMD.Token)
            .then(() => this.sendPackage(Package.requestToken()))
            .then(() => this.waitFor(CMDIndicator.Answer, CMD.Token))
            .then(() => this.status?.("handle requested"))
            .catch((err) => this.error?.(err));
    }

    async releaseHandle(): Promise<void> {
        this.status?.("releasing handle");

        return this.sendPackage(Package.offerToken())
            .then(() => this.waitFor(CMDIndicator.CmdReq, CMD.Token))
            .then(() => this.sendPackage(Package.releaseToken()))

            // if release worked, then the next package will be token offer again
            .then(() => this.waitFor(CMDIndicator.Offer, CMD.Token))
            .then(() => this.status?.("handle released"))
            .catch((err) => this.error?.(err));
    }

    private async sendPackage(pak: Package): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                const data = pak.toBuffer();
                if (this.debugMode) console.log("->>", data);

                this.serialPort.write(data);
                this.serialPort.drain(() => resolve());
            }
            catch (error) {
                reject(error);
            }
        });
    }

    private async waitFor(cmdInd: CMDIndicator, cmd: CMD): Promise<Package> {
        this.status?.("waiting for package")

        let retry = 0;

        while (retry <= this.retryCount) {
            if (retry > 0) {
                if (this.debugMode) console.log("retry", retry);
            }

            const nextPak = await this.getNextPackage();
            if (nextPak.cmdIndicator === cmdInd && nextPak.cmd === cmd) {
                return Promise.resolve(nextPak);
            }
            else {
                retry++;
            }
        }

        return Promise.reject(new WrongPackage());
    }

    private async getNextPackage(): Promise<Package> {
        const [buffer] = await once(this.parser, "data");
        if (this.debugMode) console.log("<<-", buffer);

        return Promise.resolve(Package.fromBuffer(buffer));
    }

}


export class WrongPackage extends Error {
    constructor() {
        super("expected package did not arrive");
    }
}
