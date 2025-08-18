import { NodeAPI, NodeDef } from "node-red";
import { Okotemp } from "./oekotemp";
import { SerialPortNode, SerialSingleton } from "./singleton";


interface OkotempConfig extends NodeDef {
    serial: string
}



export = function (RED: NodeAPI) {
    RED.nodes.registerType("okotemp-read", function (config: OkotempConfig) {
        RED.nodes.createNode(this, config);

        const serial = RED.nodes.getNode(config.serial) as SerialPortNode;
        if (!serial) {
            return null;
        }
        if (!serial.singleton) {
            serial.singleton = new SerialSingleton();
        }


        this.on("input", (msg, send, done) => {
            try {
                const serial = RED.nodes.getNode(config.serial) as SerialPortNode;
                if (!serial) {
                    done(new Error("serial port config node not available"));
                    return null;
                }

                if (serial.singleton.inUse) {
                    this.status({
                        fill: "yellow",
                        shape: "ring",
                        text: "waiting"
                    });

                    serial.singleton.event.once("done", () => this.receive(msg));
                    return;
                }
                else {
                    serial.singleton.inUse = true;
                }

                const okotemp = new Okotemp(serial.serialport, serial.serialbaud);
                okotemp.setCallbacks(
                    msg => {
                        this.status({
                            fill: "blue",
                            shape: "dot",
                            text: msg
                        });
                    },
                    err => {
                        this.status({
                            fill: "red",
                            shape: "dot",
                            text: String(err)
                        });
                    }
                );

                okotemp.requestData()
                .then(p => {
                    this.status({});
                    
                    msg.payload = p.data;
                    send(msg);
                    done();
                })
                .catch(err => done(err))
                .finally(() => {
                    okotemp.close();

                    serial.singleton.inUse = false;
                    serial.singleton.event.emit("done");

                    done();
                });
            }
            catch (error) {
                if (error instanceof Error) {
                    done(error);
                }
                else {
                    done(new Error(String(error)));
                }
            }

        });
    });
}
