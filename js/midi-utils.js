/**
 * MIDI工具库
 * 提供MIDI文件解析和生成功能
 */

class MidiUtils {
    constructor() {
        this.MIDI_HEADER_SIZE = 14;
        this.MIDI_TRACK_HEADER_SIZE = 8;
    }

    // 解析MIDI文件
    parseMidiFile(arrayBuffer) {
        if (!arrayBuffer || arrayBuffer.byteLength < 14) {
            throw new Error('文件太小，不是有效的MIDI文件');
        }

        const dataView = new DataView(arrayBuffer);
        let offset = 0;

        try {
            // 解析MIDI文件头
            const header = this.parseMidiHeader(dataView, offset);
            offset += this.MIDI_HEADER_SIZE;

            const tracks = [];
            
            // 解析每个音轨
            for (let i = 0; i < header.numTracks; i++) {
                if (offset + this.MIDI_TRACK_HEADER_SIZE > arrayBuffer.byteLength) {
                    throw new Error(`音轨 ${i + 1} 超出文件范围`);
                }
                
                const track = this.parseMidiTrack(dataView, offset);
                tracks.push(track);
                offset += track.length + this.MIDI_TRACK_HEADER_SIZE;
            }

            return {
                header: header,
                tracks: tracks
            };
        } catch (error) {
            throw new Error('MIDI文件解析失败: ' + error.message);
        }
    }

    // 解析MIDI文件头
    parseMidiHeader(dataView, offset) {
        if (offset + 14 > dataView.byteLength) {
            throw new Error('文件头不完整');
        }

        const header = {};
        
        // 检查文件标识符
        const chunkType = String.fromCharCode(
            dataView.getUint8(offset),
            dataView.getUint8(offset + 1),
            dataView.getUint8(offset + 2),
            dataView.getUint8(offset + 3)
        );
        
        if (chunkType !== 'MThd') {
            throw new Error('不是有效的MIDI文件头，期望 "MThd"，实际: "' + chunkType + '"');
        }

        header.chunkType = chunkType;
        header.length = dataView.getUint32(offset + 4);
        
        // 验证头部长度
        if (header.length !== 6) {
            throw new Error('MIDI文件头长度错误，期望 6，实际: ' + header.length);
        }
        
        header.format = dataView.getUint16(offset + 8);
        header.numTracks = dataView.getUint16(offset + 10);
        header.ticksPerQuarterNote = dataView.getUint16(offset + 12);

        // 验证基本参数
        if (header.format < 0 || header.format > 2) {
            throw new Error('MIDI格式错误，期望 0-2，实际: ' + header.format);
        }
        
        if (header.numTracks < 1) {
            throw new Error('音轨数量错误，期望 >= 1，实际: ' + header.numTracks);
        }
        
        if (header.ticksPerQuarterNote < 1) {
            throw new Error('每四分音符时钟数错误，期望 >= 1，实际: ' + header.ticksPerQuarterNote);
        }

        return header;
    }

    // 解析MIDI音轨
    parseMidiTrack(dataView, offset) {
        if (offset + 8 > dataView.byteLength) {
            throw new Error('音轨头不完整');
        }

        const track = {
            events: [],
            length: 0
        };

        // 检查音轨标识符
        const chunkType = String.fromCharCode(
            dataView.getUint8(offset),
            dataView.getUint8(offset + 1),
            dataView.getUint8(offset + 2),
            dataView.getUint8(offset + 3)
        );

        if (chunkType !== 'MTrk') {
            throw new Error('不是有效的音轨头，期望 "MTrk"，实际: "' + chunkType + '"');
        }

        track.length = dataView.getUint32(offset + 4);
        
        // 验证音轨长度
        if (track.length < 0 || offset + 8 + track.length > dataView.byteLength) {
            throw new Error('音轨长度错误: ' + track.length);
        }
        
        const trackData = new DataView(dataView.buffer, offset + 8, track.length);

        let trackOffset = 0;
        let lastStatus = 0;

        // 解析音轨事件
        while (trackOffset < track.length) {
            const deltaTime = this.readVariableLength(trackData, trackOffset);
            trackOffset += deltaTime.bytesRead;

            if (trackOffset >= track.length) break;

            const event = this.parseMidiEvent(trackData, trackOffset, lastStatus);
            trackOffset += event.bytesRead;
            lastStatus = event.status;

            track.events.push({
                deltaTime: deltaTime.value,
                ...event
            });
        }

        return track;
    }

    // 解析MIDI事件
    parseMidiEvent(dataView, offset, lastStatus) {
        const event = {};
        let bytesRead = 0;

        let status = dataView.getUint8(offset);
        bytesRead++;

        // 检查是否为运行状态
        if (status < 0x80) {
            status = lastStatus;
            bytesRead = 0;
        }

        event.status = status;
        event.type = status & 0xF0;
        event.channel = status & 0x0F;

        switch (event.type) {
            case 0x80: // Note Off
                event.note = dataView.getUint8(offset + bytesRead);
                event.velocity = dataView.getUint8(offset + bytesRead + 1);
                bytesRead += 2;
                break;

            case 0x90: // Note On
                event.note = dataView.getUint8(offset + bytesRead);
                event.velocity = dataView.getUint8(offset + bytesRead + 1);
                bytesRead += 2;
                break;

            case 0xA0: // Aftertouch
                event.note = dataView.getUint8(offset + bytesRead);
                event.pressure = dataView.getUint8(offset + bytesRead + 1);
                bytesRead += 2;
                break;

            case 0xB0: // Controller Change
                event.controller = dataView.getUint8(offset + bytesRead);
                event.value = dataView.getUint8(offset + bytesRead + 1);
                bytesRead += 2;
                break;

            case 0xC0: // Program Change
                event.program = dataView.getUint8(offset + bytesRead);
                bytesRead += 1;
                break;

            case 0xD0: // Channel Aftertouch
                event.pressure = dataView.getUint8(offset + bytesRead);
                bytesRead += 1;
                break;

            case 0xE0: // Pitch Bend
                event.lsb = dataView.getUint8(offset + bytesRead);
                event.msb = dataView.getUint8(offset + bytesRead + 1);
                event.value = (event.msb << 7) | event.lsb;
                bytesRead += 2;
                break;

            case 0xF0: // System Exclusive
                if (status === 0xFF) {
                    // Meta Event
                    const metaType = dataView.getUint8(offset + bytesRead);
                    bytesRead++;
                    
                    const length = this.readVariableLength(dataView, offset + bytesRead);
                    bytesRead += length.bytesRead;
                    
                    event.metaType = metaType;
                    event.data = new Uint8Array(dataView.buffer, offset + bytesRead, length.value);
                    bytesRead += length.value;
                } else {
                    // System Exclusive
                    const length = this.readVariableLength(dataView, offset + bytesRead);
                    bytesRead += length.bytesRead;
                    
                    event.data = new Uint8Array(dataView.buffer, offset + bytesRead, length.value);
                    bytesRead += length.value;
                }
                break;

            default:
                throw new Error('Unknown MIDI event type: 0x' + event.type.toString(16));
        }

        event.bytesRead = bytesRead;
        return event;
    }

    // 读取可变长度值
    readVariableLength(dataView, offset) {
        let value = 0;
        let bytesRead = 0;

        while (bytesRead < 4) {
            const byte = dataView.getUint8(offset + bytesRead);
            bytesRead++;
            
            value = (value << 7) | (byte & 0x7F);
            
            if ((byte & 0x80) === 0) {
                break;
            }
        }

        return { value, bytesRead };
    }

    // 写入可变长度值
    writeVariableLength(value) {
        const bytes = [];
        
        if (value === 0) {
            return [0];
        }

        while (value > 0) {
            bytes.unshift(value & 0x7F);
            value >>= 7;
        }

        // 设置最高位，除了最后一个字节
        for (let i = 0; i < bytes.length - 1; i++) {
            bytes[i] |= 0x80;
        }

        return bytes;
    }

    // 创建MIDI文件
    createMidiFile(tracks, ticksPerQuarterNote = 480) {
        const header = this.createMidiHeader(tracks.length, ticksPerQuarterNote);
        const trackData = tracks.map(track => this.createMidiTrack(track));
        
        const totalLength = header.length + trackData.reduce((sum, track) => sum + track.length, 0);
        const buffer = new ArrayBuffer(totalLength);
        const dataView = new DataView(buffer);
        
        let offset = 0;
        
        // 写入文件头
        this.writeMidiHeader(dataView, offset, header);
        offset += header.length;
        
        // 写入音轨数据
        trackData.forEach(track => {
            dataView.setUint8(offset, track.data[0]);
            offset++;
            for (let i = 1; i < track.data.length; i++) {
                dataView.setUint8(offset, track.data[i]);
                offset++;
            }
        });
        
        return buffer;
    }

    // 创建MIDI文件头
    createMidiHeader(numTracks, ticksPerQuarterNote) {
        return {
            chunkType: 'MThd',
            length: 6,
            format: 1,
            numTracks: numTracks,
            ticksPerQuarterNote: ticksPerQuarterNote
        };
    }

    // 写入MIDI文件头
    writeMidiHeader(dataView, offset, header) {
        // 写入标识符
        for (let i = 0; i < 4; i++) {
            dataView.setUint8(offset + i, header.chunkType.charCodeAt(i));
        }
        
        // 写入长度
        dataView.setUint32(offset + 4, header.length);
        
        // 写入格式
        dataView.setUint16(offset + 8, header.format);
        
        // 写入音轨数
        dataView.setUint16(offset + 10, header.numTracks);
        
        // 写入每四分音符的时钟数
        dataView.setUint16(offset + 12, header.ticksPerQuarterNote);
    }

    // 创建MIDI音轨
    createMidiTrack(events) {
        const trackData = [];
        
        // 音轨头
        trackData.push(...'MTrk'.split('').map(c => c.charCodeAt(0)));
        
        // 音轨长度（稍后填充）
        trackData.push(0, 0, 0, 0);
        
        const trackStart = trackData.length;
        
        // 写入事件
        events.forEach(event => {
            // 写入时间差
            trackData.push(...this.writeVariableLength(event.deltaTime));
            
            // 写入状态字节
            trackData.push(event.status);
            
            // 写入事件数据
            switch (event.type) {
                case 0x80: // Note Off
                case 0x90: // Note On
                    trackData.push(event.note, event.velocity);
                    break;
                    
                case 0xB0: // Controller Change
                    trackData.push(event.controller, event.value);
                    break;
                    
                case 0xC0: // Program Change
                    trackData.push(event.program);
                    break;
                    
                case 0xE0: // Pitch Bend
                    trackData.push(event.lsb, event.msb);
                    break;
            }
        });
        
        // 写入音轨结束事件
        trackData.push(0, 0xFF, 0x2F, 0x00);
        
        // 计算并写入音轨长度
        const trackLength = trackData.length - trackStart;
        trackData[4] = (trackLength >> 24) & 0xFF;
        trackData[5] = (trackLength >> 16) & 0xFF;
        trackData[6] = (trackLength >> 8) & 0xFF;
        trackData[7] = trackLength & 0xFF;
        
        return {
            data: new Uint8Array(trackData),
            length: trackData.length
        };
    }

    // 将录制的事件转换为MIDI音轨
    eventsToMidiTrack(events, ticksPerQuarterNote = 480) {
        const midiEvents = [];
        let lastTime = 0;
        
        events.forEach(event => {
            const deltaTime = Math.round((event.timestamp / 1000) * ticksPerQuarterNote * 2) - lastTime;
            lastTime += deltaTime;
            
            let status, type;
            
            switch (event.type) {
                case 'noteon':
                    status = 0x90 | event.channel;
                    type = 0x90;
                    midiEvents.push({
                        deltaTime: deltaTime,
                        status: status,
                        type: type,
                        channel: event.channel,
                        note: event.note,
                        velocity: event.velocity
                    });
                    break;
                    
                case 'noteoff':
                    status = 0x80 | event.channel;
                    type = 0x80;
                    midiEvents.push({
                        deltaTime: deltaTime,
                        status: status,
                        type: type,
                        channel: event.channel,
                        note: event.note,
                        velocity: 0
                    });
                    break;
            }
        });
        
        return midiEvents;
    }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MidiUtils;
} else {
    window.MidiUtils = MidiUtils;
}
