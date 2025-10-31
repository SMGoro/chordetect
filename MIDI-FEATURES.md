# MIDI功能说明

## 新增功能

本次更新为Chordetect添加了完整的MIDI播放、录制、导入导出功能。

### 1. MIDI播放器
- **播放控制**: 支持播放、暂停、停止MIDI文件
- **进度显示**: 实时显示播放进度和时间
- **进度条**: 可拖拽跳转到指定时间点
- **文件加载**: 支持加载标准MIDI文件(.mid, .midi)

### 2. MIDI录制器
- **实时录制**: 录制MIDI键盘输入的所有事件
- **事件捕获**: 捕获音符开/关、控制器变化等MIDI事件
- **时间戳记录**: 精确记录每个事件的时间戳
- **录制状态**: 实时显示录制状态和录制事件数量

### 3. MIDI文件导入导出
- **文件导入**: 支持拖拽或选择MIDI文件导入
- **文件导出**: 将录制的数据导出为标准MIDI文件
- **格式兼容**: 支持标准MIDI文件格式

### 4. 用户界面
- **专用面板**: 在设置中添加了MIDI播放器标签页
- **直观控制**: 清晰的播放控制按钮和状态显示
- **实时反馈**: 播放状态、录制状态、时间显示等实时更新
- **响应式设计**: 适配不同屏幕尺寸

## 技术实现

### 核心组件

1. **MidiPlayer类** (`js/midi-player.js`)
   - 负责MIDI文件的播放控制
   - 管理播放状态和时间
   - 处理录制功能
   - 提供回调接口

2. **MidiUtils类** (`js/midi-utils.js`)
   - MIDI文件解析和生成
   - 支持标准MIDI文件格式
   - 事件转换和处理
   - 可变长度值处理

### 主要功能

#### MIDI文件解析
```javascript
// 解析MIDI文件
const parsedData = midiUtils.parseMidiFile(arrayBuffer);
// 获取文件头信息
const header = parsedData.header;
// 获取音轨数据
const tracks = parsedData.tracks;
```

#### MIDI文件生成
```javascript
// 创建MIDI音轨
const midiTrack = midiUtils.eventsToMidiTrack(recordedEvents);
// 生成MIDI文件
const midiData = midiUtils.createMidiFile([midiTrack]);
```

#### 播放控制
```javascript
// 播放MIDI
midiPlayer.play();
// 暂停播放
midiPlayer.pause();
// 停止播放
midiPlayer.stop();
```

#### 录制功能
```javascript
// 开始录制
midiPlayer.startRecording();
// 录制MIDI事件
midiPlayer.recordMidiEvent(event);
// 停止录制
const recordedData = midiPlayer.stopRecording();
```

## 使用方法

### 1. 播放MIDI文件
1. 打开设置面板
2. 切换到"MIDI播放器"标签页
3. 点击"加载MIDI文件"选择MIDI文件
4. 使用播放控制按钮控制播放

### 2. 录制MIDI
1. 确保MIDI键盘已连接
2. 在MIDI播放器面板中点击"录制"按钮
3. 在MIDI键盘上演奏
4. 点击"停止录制"完成录制
5. 点击"导出MIDI"保存录制的文件

### 3. 导入MIDI文件
- 支持拖拽MIDI文件到页面
- 或使用"加载MIDI文件"按钮选择文件

## 文件结构

```
chordetect/
├── js/
│   ├── midi-player.js      # MIDI播放器核心类
│   ├── midi-utils.js       # MIDI工具库
│   └── app.js              # 主应用（已更新）
├── i18n/
│   └── i18nMessages.js     # 国际化文件（已更新）
├── index.html              # 主页面（已更新）
├── test-midi.html          # MIDI功能测试页面
└── MIDI-FEATURES.md        # 本说明文件
```

## 国际化支持

新增的MIDI功能完全支持中英文双语：

### 中文界面
- MIDI播放器
- 播放/暂停/停止
- 录制/停止录制
- 导入/导出MIDI

### 英文界面
- MIDI Player
- Play/Pause/Stop
- Record/Stop Recording
- Import/Export MIDI

## 测试

使用 `test-midi.html` 页面可以测试所有MIDI功能：

1. 打开测试页面
2. 测试MIDI播放器功能
3. 测试录制功能
4. 测试MIDI工具库

## 兼容性

- 支持现代浏览器（Chrome, Firefox, Safari, Edge）
- 需要Web MIDI API支持（用于MIDI键盘输入）
- 支持标准MIDI文件格式

## 注意事项

1. **浏览器兼容性**: 某些功能需要现代浏览器支持
2. **MIDI键盘**: 录制功能需要连接MIDI键盘
3. **文件格式**: 仅支持标准MIDI文件格式
4. **性能**: 大型MIDI文件可能影响性能

## 未来计划

- [ ] 支持更多MIDI文件格式
- [ ] 添加MIDI事件编辑功能
- [ ] 支持多音轨录制
- [ ] 添加MIDI效果处理
- [ ] 支持MIDI文件拖拽导入

