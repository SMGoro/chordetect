/**
 * MIDI Player Component
 * 提供MIDI文件播放、录制、导入导出功能
 */

// MIDI播放器类
class MidiPlayer {
    constructor() {
        this.isPlaying = false;
        this.isPaused = false;
        this.isRecording = false;
        this.currentMidiData = null;
        this.parsedMidiData = null;
        this.recordedEvents = [];
        this.recordingStartTime = 0;
        this.playbackStartTime = 0;
        this.currentTime = 0;
        this.totalTime = 0;
        this.animationId = null;
        this.midiUtils = new MidiUtils();
        this.callbacks = {
            onPlay: null,
            onPause: null,
            onStop: null,
            onTimeUpdate: null,
            onRecordingStart: null,
            onRecordingStop: null
        };
    }

    // 加载MIDI文件
    loadMidiFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    this.currentMidiData = e.target.result;
                    
                    // 检查文件大小
                    if (this.currentMidiData.byteLength < 14) {
                        throw new Error('文件太小，不是有效的MIDI文件');
                    }
                    
                    // 解析MIDI文件
                    this.parsedMidiData = this.midiUtils.parseMidiFile(this.currentMidiData);
                    
                    // 验证解析结果
                    if (!this.parsedMidiData || !this.parsedMidiData.header) {
                        throw new Error('MIDI文件解析失败');
                    }
                    
                    this.totalTime = this.calculateMidiDuration(this.parsedMidiData);
                    resolve(this.currentMidiData);
                } catch (error) {
                    console.error('MIDI文件解析错误:', error);
                    reject(new Error('MIDI文件格式错误: ' + error.message));
                }
            };
            reader.onerror = (error) => {
                reject(new Error('文件读取失败: ' + error.message));
            };
            reader.readAsArrayBuffer(file);
        });
    }

    // 计算MIDI文件时长
    calculateMidiDuration(parsedMidiData) {
        if (!parsedMidiData || !parsedMidiData.tracks) {
            return 60000; // 默认1分钟
        }

        let maxTime = 0;
        const ticksPerQuarterNote = parsedMidiData.header.ticksPerQuarterNote;
        
        // 计算每个音轨的总时间
        parsedMidiData.tracks.forEach(track => {
            let trackTime = 0;
            track.events.forEach(event => {
                trackTime += event.deltaTime;
            });
            
            // 转换为毫秒（假设120 BPM）
            const timeInMs = (trackTime / ticksPerQuarterNote) * (60000 / 120);
            maxTime = Math.max(maxTime, timeInMs);
        });

        return maxTime || 60000;
    }

    // 播放MIDI
    play() {
        if (!this.currentMidiData) {
            throw new Error('No MIDI file loaded');
        }

        if (this.isPaused) {
            this.resume();
            return;
        }

        this.isPlaying = true;
        this.isPaused = false;
        this.playbackStartTime = Date.now() - this.currentTime;
        
        this.startAnimation();
        this.callbacks.onPlay && this.callbacks.onPlay();
    }

    // 暂停播放
    pause() {
        this.isPlaying = false;
        this.isPaused = true;
        this.stopAnimation();
        this.callbacks.onPause && this.callbacks.onPause();
    }

    // 恢复播放
    resume() {
        this.isPlaying = true;
        this.isPaused = false;
        this.playbackStartTime = Date.now() - this.currentTime;
        this.startAnimation();
    }

    // 停止播放
    stop() {
        this.isPlaying = false;
        this.isPaused = false;
        this.currentTime = 0;
        this.stopAnimation();
        this.callbacks.onStop && this.callbacks.onStop();
    }

    // 开始录制
    startRecording() {
        this.isRecording = true;
        this.recordedEvents = [];
        this.recordingStartTime = Date.now();
        this.callbacks.onRecordingStart && this.callbacks.onRecordingStart();
    }

    // 停止录制
    stopRecording() {
        this.isRecording = false;
        this.callbacks.onRecordingStop && this.callbacks.onRecordingStop();
        return this.recordedEvents;
    }

    // 录制MIDI事件
    recordMidiEvent(event) {
        if (this.isRecording) {
            const timestamp = Date.now() - this.recordingStartTime;
            this.recordedEvents.push({
                ...event,
                timestamp: timestamp
            });
        }
    }

    // 导出录制的数据为MIDI文件
    exportRecordedMidi() {
        if (this.recordedEvents.length === 0) {
            throw new Error('No recorded data to export');
        }

        // 将录制的事件转换为MIDI音轨
        const midiTrack = this.midiUtils.eventsToMidiTrack(this.recordedEvents);
        
        // 创建MIDI文件
        const midiData = this.midiUtils.createMidiFile([midiTrack]);
        return midiData;
    }

    // 设置时间
    setCurrentTime(time) {
        this.currentTime = Math.max(0, Math.min(time, this.totalTime));
    }

    // 获取当前时间
    getCurrentTime() {
        return this.currentTime;
    }

    // 获取总时长
    getTotalTime() {
        return this.totalTime;
    }

    // 获取播放进度（0-1）
    getProgress() {
        return this.totalTime > 0 ? this.currentTime / this.totalTime : 0;
    }

    // 开始动画循环
    startAnimation() {
        const animate = () => {
            if (this.isPlaying) {
                this.currentTime = Date.now() - this.playbackStartTime;
                if (this.currentTime >= this.totalTime) {
                    this.stop();
                } else {
                    this.callbacks.onTimeUpdate && this.callbacks.onTimeUpdate(this.currentTime);
                    this.animationId = requestAnimationFrame(animate);
                }
            }
        };
        this.animationId = requestAnimationFrame(animate);
    }

    // 停止动画循环
    stopAnimation() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    // 设置回调函数
    setCallback(event, callback) {
        if (this.callbacks.hasOwnProperty(event)) {
            this.callbacks[event] = callback;
        }
    }

    // 格式化时间显示
    formatTime(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    // 销毁播放器
    destroy() {
        this.stop();
        this.stopRecording();
        this.currentMidiData = null;
        this.recordedEvents = [];
    }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MidiPlayer;
} else {
    window.MidiPlayer = MidiPlayer;
}
