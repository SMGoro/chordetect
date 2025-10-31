/**
 * 测试MIDI文件生成器
 * 用于生成简单的测试MIDI文件
 */

class TestMidiGenerator {
    constructor() {
        this.midiUtils = new MidiUtils();
    }

    // 生成简单的测试MIDI文件
    generateTestMidi() {
        // 创建一个简单的C大调音阶
        const events = [];
        const notes = [60, 62, 64, 65, 67, 69, 71, 72]; // C大调音阶
        const velocity = 100;
        const noteDuration = 480; // 四分音符长度

        let currentTime = 0;

        // 添加音符开事件
        notes.forEach(note => {
            events.push({
                deltaTime: currentTime,
                status: 0x90, // Note On
                type: 0x90,
                channel: 0,
                note: note,
                velocity: velocity
            });

            // 添加音符关事件
            events.push({
                deltaTime: noteDuration,
                status: 0x80, // Note Off
                type: 0x80,
                channel: 0,
                note: note,
                velocity: 0
            });

            currentTime = 0; // 重置时间差，因为音符关事件已经包含了持续时间
        });

        // 创建MIDI文件
        const midiData = this.midiUtils.createMidiFile([events]);
        return midiData;
    }

    // 生成和弦测试MIDI文件
    generateChordTestMidi() {
        const events = [];
        const chords = [
            [60, 64, 67], // C大三和弦
            [62, 65, 69], // D小三和弦
            [64, 67, 71], // E小三和弦
            [65, 69, 72], // F大三和弦
        ];
        const velocity = 100;
        const chordDuration = 960; // 二分音符长度

        chords.forEach((chord, chordIndex) => {
            let currentTime = chordIndex === 0 ? 0 : chordDuration;

            // 添加和弦中所有音符的开事件
            chord.forEach(note => {
                events.push({
                    deltaTime: currentTime,
                    status: 0x90, // Note On
                    type: 0x90,
                    channel: 0,
                    note: note,
                    velocity: velocity
                });
                currentTime = 0; // 后续音符时间差为0
            });

            // 添加和弦中所有音符的关事件
            chord.forEach(note => {
                events.push({
                    deltaTime: chordDuration,
                    status: 0x80, // Note Off
                    type: 0x80,
                    channel: 0,
                    note: note,
                    velocity: 0
                });
            });
        });

        // 创建MIDI文件
        const midiData = this.midiUtils.createMidiFile([events]);
        return midiData;
    }

    // 生成随机测试MIDI文件
    generateRandomTestMidi() {
        const events = [];
        const numNotes = 20;
        const minNote = 48; // C3
        const maxNote = 72; // C5
        const velocity = 80;
        const maxDuration = 480;

        for (let i = 0; i < numNotes; i++) {
            const note = Math.floor(Math.random() * (maxNote - minNote + 1)) + minNote;
            const duration = Math.floor(Math.random() * maxDuration) + 120;
            const delay = Math.floor(Math.random() * 240);

            // 音符开
            events.push({
                deltaTime: delay,
                status: 0x90,
                type: 0x90,
                channel: 0,
                note: note,
                velocity: velocity
            });

            // 音符关
            events.push({
                deltaTime: duration,
                status: 0x80,
                type: 0x80,
                channel: 0,
                note: note,
                velocity: 0
            });
        }

        // 创建MIDI文件
        const midiData = this.midiUtils.createMidiFile([events]);
        return midiData;
    }

    // 下载MIDI文件
    downloadMidiFile(midiData, filename) {
        const blob = new Blob([midiData], { type: 'audio/midi' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // 生成并下载测试文件
    downloadTestFiles() {
        console.log('生成测试MIDI文件...');
        
        // 生成音阶测试文件
        const scaleMidi = this.generateTestMidi();
        this.downloadMidiFile(scaleMidi, 'test-scale.mid');
        
        // 生成和弦测试文件
        const chordMidi = this.generateChordTestMidi();
        this.downloadMidiFile(chordMidi, 'test-chords.mid');
        
        // 生成随机测试文件
        const randomMidi = this.generateRandomTestMidi();
        this.downloadMidiFile(randomMidi, 'test-random.mid');
        
        console.log('测试MIDI文件生成完成！');
    }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TestMidiGenerator;
} else {
    window.TestMidiGenerator = TestMidiGenerator;
}

