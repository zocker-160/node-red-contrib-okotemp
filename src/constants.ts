
//export const MSG_START = Buffer.from("FFFF", "hex");
export const MSG_START = Buffer.from([0xFF, 0xFF]);
export const MSG_END = Buffer.from([0xFE, 0xFE]);


export const enum ID {
    Local = 0x05,
    Remote = 0x01,
}

export const enum CMDIndicator {
    Data = 0x00,
    CmdReq = 0x01,
    Answer = 0x02,
    Offer = 0x03,
    Error = 0x0A,
}


export const enum CMD {
    Unknown = 0x00,
    ScanNw = 0x01,
    Token = 0x05,

    DataOekotemp = 0x64,
    DataOekotemp24 = 0x6E,

    ParamDefault = 0x78,
    ParamRead = 0x79,
    ParamWrite = 0x7A,
}
