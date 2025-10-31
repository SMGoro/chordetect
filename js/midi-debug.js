/**
 * MIDI调试工具
 * 用于诊断MIDI文件加载问题
 */

class MidiDebugger {
    constructor() {
        this.midiUtils = new MidiUtils();
    }

    // 分析MIDI文件
    analyzeMidiFile(arrayBuffer) {
        const analysis = {
            isValid: false,
            errors: [],
            warnings: [],
            info: {},
            rawData: null
        };

        try {
            // 基本文件信息
            analysis.info.fileSize = arrayBuffer.byteLength;
            analysis.info.fileSizeKB = (arrayBuffer.byteLength / 1024).toFixed(2);

            // 检查文件大小
            if (arrayBuffer.byteLength < 14) {
                analysis.errors.push('文件太小，不是有效的MIDI文件');
                return analysis;
            }

            // 读取文件头
            const dataView = new DataView(arrayBuffer);
            const header = this.analyzeHeader(dataView, 0);
            analysis.info.header = header;

            if (header.errors.length > 0) {
                analysis.errors.push(...header.errors);
                return analysis;
            }

            // 分析音轨
            let offset = 14;
            const tracks = [];
            
            for (let i = 0; i < header.numTracks; i++) {
                const trackAnalysis = this.analyzeTrack(dataView, offset, i);
                tracks.push(trackAnalysis);
                offset += trackAnalysis.length + 8;
            }

            analysis.info.tracks = tracks;
            analysis.isValid = true;

            // 检查是否有警告
            tracks.forEach((track, index) => {
                if (track.warnings.length > 0) {
                    analysis.warnings.push(`音轨 ${index + 1}: ${track.warnings.join(', ')}`);
                }
            });

        } catch (error) {
            analysis.errors.push('分析过程中发生错误: ' + error.message);
        }

        return analysis;
    }

    // 分析MIDI文件头
    analyzeHeader(dataView, offset) {
        const header = {
            chunkType: '',
            length: 0,
            format: 0,
            numTracks: 0,
            ticksPerQuarterNote: 0,
            errors: [],
            warnings: []
        };

        try {
            // 读取标识符
            header.chunkType = String.fromCharCode(
                dataView.getUint8(offset),
                dataView.getUint8(offset + 1),
                dataView.getUint8(offset + 2),
                dataView.getUint8(offset + 3)
            );

            if (header.chunkType !== 'MThd') {
                header.errors.push(`无效的文件头标识符: "${header.chunkType}"，期望: "MThd"`);
                return header;
            }

            // 读取头部长度
            header.length = dataView.getUint32(offset + 4);
            if (header.length !== 6) {
                header.errors.push(`头部长度错误: ${header.length}，期望: 6`);
            }

            // 读取格式
            header.format = dataView.getUint16(offset + 8);
            if (header.format < 0 || header.format > 2) {
                header.errors.push(`MIDI格式错误: ${header.format}，期望: 0-2`);
            }

            // 读取音轨数
            header.numTracks = dataView.getUint16(offset + 10);
            if (header.numTracks < 1) {
                header.errors.push(`音轨数量错误: ${header.numTracks}，期望: >= 1`);
            }

            // 读取时钟数
            header.ticksPerQuarterNote = dataView.getUint16(offset + 12);
            if (header.ticksPerQuarterNote < 1) {
                header.errors.push(`每四分音符时钟数错误: ${header.ticksPerQuarterNote}，期望: >= 1`);
            }

            // 添加警告
            if (header.numTracks > 10) {
                header.warnings.push(`音轨数量较多: ${header.numTracks}`);
            }

            if (header.ticksPerQuarterNote > 960) {
                header.warnings.push(`时钟数较高: ${header.ticksPerQuarterNote}`);
            }

        } catch (error) {
            header.errors.push('读取文件头时发生错误: ' + error.message);
        }

        return header;
    }

    // 分析MIDI音轨
    analyzeTrack(dataView, offset, trackIndex) {
        const track = {
            index: trackIndex,
            chunkType: '',
            length: 0,
            events: [],
            errors: [],
            warnings: []
        };

        try {
            // 检查音轨标识符
            track.chunkType = String.fromCharCode(
                dataView.getUint8(offset),
                dataView.getUint8(offset + 1),
                dataView.getUint8(offset + 2),
                dataView.getUint8(offset + 3)
            );

            if (track.chunkType !== 'MTrk') {
                track.errors.push(`无效的音轨标识符: "${track.chunkType}"，期望: "MTrk"`);
                return track;
            }

            // 读取音轨长度
            track.length = dataView.getUint32(offset + 4);
            if (track.length < 0 || offset + 8 + track.length > dataView.byteLength) {
                track.errors.push(`音轨长度错误: ${track.length}`);
                return track;
            }

            // 分析音轨事件
            const trackData = new DataView(dataView.buffer, offset + 8, track.length);
            let trackOffset = 0;
            let lastStatus = 0;
            let eventCount = 0;

            while (trackOffset < track.length && eventCount < 1000) { // 限制事件数量避免无限循环
                try {
                    const deltaTime = this.readVariableLength(trackData, trackOffset);
                    trackOffset += deltaTime.bytesRead;

                    if (trackOffset >= track.length) break;

                    const event = this.analyzeEvent(trackData, trackOffset, lastStatus);
                    trackOffset += event.bytesRead;
                    lastStatus = event.status;

                    track.events.push({
                        deltaTime: deltaTime.value,
                        ...event
                    });

                    eventCount++;

                } catch (error) {
                    track.errors.push(`解析事件 ${eventCount} 时发生错误: ${error.message}`);
                    break;
                }
            }

            if (eventCount >= 1000) {
                track.warnings.push('事件数量过多，可能存在问题');
            }

        } catch (error) {
            track.errors.push('分析音轨时发生错误: ' + error.message);
        }

        return track;
    }

    // 分析MIDI事件
    analyzeEvent(dataView, offset, lastStatus) {
        const event = {
            status: 0,
            type: 0,
            channel: 0,
            bytesRead: 0
        };

        let status = dataView.getUint8(offset);
        event.bytesRead = 1;

        // 检查是否为运行状态
        if (status < 0x80) {
            status = lastStatus;
            event.bytesRead = 0;
        }

        event.status = status;
        event.type = status & 0xF0;
        event.channel = status & 0x0F;

        // 根据事件类型读取数据
        switch (event.type) {
            case 0x80: // Note Off
            case 0x90: // Note On
                if (offset + event.bytesRead + 2 > dataView.byteLength) {
                    throw new Error('事件数据不完整');
                }
                event.note = dataView.getUint8(offset + event.bytesRead);
                event.velocity = dataView.getUint8(offset + event.bytesRead + 1);
                event.bytesRead += 2;
                break;

            case 0xB0: // Controller Change
                if (offset + event.bytesRead + 2 > dataView.byteLength) {
                    throw new Error('事件数据不完整');
                }
                event.controller = dataView.getUint8(offset + event.bytesRead);
                event.value = dataView.getUint8(offset + event.bytesRead + 1);
                event.bytesRead += 2;
                break;

            case 0xC0: // Program Change
                if (offset + event.bytesRead + 1 > dataView.byteLength) {
                    throw new Error('事件数据不完整');
                }
                event.program = dataView.getUint8(offset + event.bytesRead);
                event.bytesRead += 1;
                break;

            case 0xE0: // Pitch Bend
                if (offset + event.bytesRead + 2 > dataView.byteLength) {
                    throw new Error('事件数据不完整');
                }
                event.lsb = dataView.getUint8(offset + event.bytesRead);
                event.msb = dataView.getUint8(offset + event.bytesRead + 1);
                event.value = (event.msb << 7) | event.lsb;
                event.bytesRead += 2;
                break;

            case 0xF0: // System Exclusive
                if (status === 0xFF) {
                    // Meta Event
                    if (offset + event.bytesRead + 1 > dataView.byteLength) {
                        throw new Error('Meta事件数据不完整');
                    }
                    event.metaType = dataView.getUint8(offset + event.bytesRead);
                    event.bytesRead++;

                    const length = this.readVariableLength(dataView, offset + event.bytesRead);
                    event.bytesRead += length.bytesRead;

                    if (offset + event.bytesRead + length.value > dataView.byteLength) {
                        throw new Error('Meta事件数据长度错误');
                    }

                    event.dataLength = length.value;
                    event.bytesRead += length.value;
                } else {
                    // System Exclusive
                    const length = this.readVariableLength(dataView, offset + event.bytesRead);
                    event.bytesRead += length.bytesRead;

                    if (offset + event.bytesRead + length.value > dataView.byteLength) {
                        throw new Error('系统独占事件数据长度错误');
                    }

                    event.dataLength = length.value;
                    event.bytesRead += length.value;
                }
                break;

            default:
                throw new Error(`未知的事件类型: 0x${event.type.toString(16)}`);
        }

        return event;
    }

    // 读取可变长度值
    readVariableLength(dataView, offset) {
        let value = 0;
        let bytesRead = 0;

        while (bytesRead < 4) {
            if (offset + bytesRead >= dataView.byteLength) {
                throw new Error('可变长度值不完整');
            }

            const byte = dataView.getUint8(offset + bytesRead);
            bytesRead++;
            
            value = (value << 7) | (byte & 0x7F);
            
            if ((byte & 0x80) === 0) {
                break;
            }
        }

        return { value, bytesRead };
    }

    // 生成分析报告
    generateReport(analysis) {
        let report = 'MIDI文件分析报告\n';
        report += '==================\n\n';

        // 基本信息
        report += `文件大小: ${analysis.info.fileSizeKB} KB\n`;
        report += `有效性: ${analysis.isValid ? '有效' : '无效'}\n\n`;

        // 错误信息
        if (analysis.errors.length > 0) {
            report += '错误:\n';
            analysis.errors.forEach(error => {
                report += `  - ${error}\n`;
            });
            report += '\n';
        }

        // 警告信息
        if (analysis.warnings.length > 0) {
            report += '警告:\n';
            analysis.warnings.forEach(warning => {
                report += `  - ${warning}\n`;
            });
            report += '\n';
        }

        // 文件头信息
        if (analysis.info.header) {
            const header = analysis.info.header;
            report += '文件头信息:\n';
            report += `  标识符: ${header.chunkType}\n`;
            report += `  长度: ${header.length}\n`;
            report += `  格式: ${header.format}\n`;
            report += `  音轨数: ${header.numTracks}\n`;
            report += `  每四分音符时钟数: ${header.ticksPerQuarterNote}\n\n`;
        }

        // 音轨信息
        if (analysis.info.tracks) {
            report += '音轨信息:\n';
            analysis.info.tracks.forEach((track, index) => {
                report += `  音轨 ${index + 1}:\n`;
                report += `    标识符: ${track.chunkType}\n`;
                report += `    长度: ${track.length} 字节\n`;
                report += `    事件数: ${track.events.length}\n`;
                
                if (track.errors.length > 0) {
                    report += `    错误: ${track.errors.join(', ')}\n`;
                }
                
                if (track.warnings.length > 0) {
                    report += `    警告: ${track.warnings.join(', ')}\n`;
                }
            });
        }

        return report;
    }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MidiDebugger;
} else {
    window.MidiDebugger = MidiDebugger;
}

