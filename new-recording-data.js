// 材科基重点.m4a（06:37.7）新增录音的逐段重点。
// 时间来自完整 121 段转写；ASR 同音词经上下文校正，不确定处不写入确定考点。
export const newRecording = {
  source: "材科基重点.m4a",
  chapterRange: "第6、7、8章",
  duration: "06:37.7",
  audio: "./assets/audio/keypoints-recording.m4a",
  transcript: "./assets/docs/keypoints-recording-transcript.json",
  machineTranscript: "./assets/docs/keypoints-recording-machine.json",
  segments: 121,
  note:
    "范围按课程实际内容归为第6、7、8章。原录音分贝较低，已关闭 VAD 后完整转写 121 段，并对同音错词作上下文校正。开头约45秒识别较模糊，只保留高置信要求；约05:31后是第14/16周安排，不计入考点。"
};

export const newRecordingUnits = [
  {
    id: "keypoints-phase",
    chapterLabel: "第6、7章",
    time: 0,
    timeLabel: "00:00–00:45",
    title: "第6、7章：相变组织、时效、调幅分解与马氏体",
    level: "了解级",
    requirements: [
      "开头约45秒涉及相变组织、界面等相关要求，采用“一般了解”口径；该段自动转写术语较模糊，不据此新增未确认公式。",
      "时效、时效硬化、调幅分解以及回火马氏体关系要求了解。",
      "马氏体及马氏体相变只要求掌握/了解基本特征，不要求深挖复杂晶体学推导。"
    ],
    tags: ["时效强化", "调幅分解", "回火马氏体", "马氏体基本特征"],
    linkTopic: "phase-transformation",
    bookPage: 282
  },
  {
    id: "keypoints-strengthening",
    chapterLabel: "第8章",
    time: 45,
    timeLabel: "00:45–03:38",
    title: "塑性变形、滑移系、屈服时效与第二相强化",
    level: "重点要求",
    requirements: [
      "塑性变形的物理意义、滑移系及其对塑性变形的影响、影响塑性变形能力的因素、滑移临界分切应力被反复点名。",
      "第七节“合金的变形与强化”要求掌握屈服平台、应变时效和时效效应对合金变形强化的影响。",
      "要能说明切过机制及第二相弥散强化机制；知道时效强化与过时效的区别。",
      "第二相对合金性能与强化机制的影响属于明确讨论内容。"
    ],
    tags: ["滑移系", "临界分切应力", "屈服平台", "应变时效", "切过机制", "过时效", "弥散强化"],
    linkTopic: "strengthening",
    bookPage: 300
  },
  {
    id: "keypoints-fracture-recovery",
    chapterLabel: "第8章",
    time: 218,
    timeLabel: "03:38–04:45",
    title: "断裂、回复与再结晶",
    level: "重点要求",
    requirements: [
      "断裂部分至少要会解释实际断裂强度为什么远低于理论断裂强度。",
      "回复阶段要求结合回复机制说明位错减少/重排、组织和性能变化。",
      "再结晶及再结晶温度被单独点出，需掌握温度、影响因素与作业中的相关计算。",
      "老师明确说所有计算题都在作业中出现，作业中会做的计算题型都要掌握。"
    ],
    tags: ["理论断裂强度", "回复机制", "位错重排", "再结晶温度", "作业计算"],
    linkTopic: "recovery",
    bookPage: 326
  },
  {
    id: "keypoints-hot-polymer",
    chapterLabel: "第8章",
    time: 282,
    timeLabel: "04:45–05:31",
    title: "热变形、蠕变、超塑性与聚合物拉伸",
    level: "理解与应用",
    requirements: [
      "热变形、蠕变和超塑性作为第十二节的一组概念被点出；转写对“是否要求机制推导”表述不够清晰，未把它写成确定免考。",
      "要能分析陶瓷塑性变形为什么困难。",
      "要会比较和分析晶态、非晶态聚合物的拉伸曲线；这部分对应教材第十四节和课后第 9 题曲线图。",
      "05:31 以后主要是复习安排与第 14/16 周上课通知，没有新增试卷考点。"
    ],
    tags: ["热变形", "蠕变", "超塑性", "陶瓷塑变", "晶态聚合物", "非晶态聚合物", "拉伸曲线"],
    linkTopic: "polymer",
    bookPage: 334
  }
];
