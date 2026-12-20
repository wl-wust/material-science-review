// 本文件是可离线使用的课程数据。教材页码采用石德珂《材料科学基础》第3版印刷页。
export const topics = [
  {
    id: "directions",
    title: "晶向指数",
    chapter: "第2章 材料中的晶体结构",
    priority: "A",
    keywords: ["晶向指数", "晶向", "米勒指数", "负指数", "原点"],
    bookPage: 37,
    audioTime: 120,
    audioPage: 1,
    summary: [
      "建立右手坐标系，选择不落在待求直线上的原点。",
      "取直线上另一点的坐标，化为互质最小整数并加方括号 [uvw]。",
      "负指数在对应数字上方加横线；同一晶向的指数只能整体同乘或同除。"
    ],
    pitfall: "原点不能选在待求晶面或晶向上；负号不是三元组前面的减号。"
  },
  {
    id: "planes",
    title: "晶面指数",
    chapter: "第2章 材料中的晶体结构",
    priority: "A",
    keywords: ["晶面指数", "晶面", "米勒指数", "截距", "取倒数"],
    bookPage: 37,
    audioTime: 220,
    audioPage: 1,
    summary: [
      "求出待定晶面在三个坐标轴上的截距，并写成以点阵常数为单位的数。",
      "将截距取倒数，再化为互质最小整数并加圆括号 (hkl)。",
      "晶面与原点平行时截距为无穷大，对应指数为 0。"
    ],
    pitfall: "先取截距、再取倒数、最后化简；只对截距取倒数，不要对晶向坐标取倒数。"
  },
  {
    id: "hexagonal-index",
    title: "六方晶系的密勒－布拉菲指数",
    chapter: "第2章 材料中的晶体结构",
    priority: "A",
    keywords: ["六方晶系", "密勒布拉菲", "四轴", "四指数", "u+v+t=0"],
    bookPage: 38,
    audioTime: 400,
    audioPage: 2,
    summary: [
      "六方晶系在基面上增加第三个轴，用 a₁、a₂、a₃、c 四轴描述晶面和晶向。",
      "四轴晶向指数满足 u + v + t = 0，可据此由三指数换算第四指数。",
      "换算时先写三轴指数 U、V、W，再令 u=(2U−V)/3、v=(2V−U)/3、t=−(u+v)、w=W。"
    ],
    pitfall: "六方晶系不能直接套用立方晶系的三指数写法；化简前先确保 u+v+t=0。"
  },
  {
    id: "crystal-structures",
    title: "BCC、FCC 与 HCP 晶体结构",
    chapter: "第2章 材料中的晶体结构",
    priority: "A",
    keywords: ["BCC", "FCC", "HCP", "体心立方", "面心立方", "密排六方", "配位数", "致密度", "滑移系"],
    bookPage: 40,
    bookEnd: 43,
    audioTime: 520,
    audioPage: 2,
    summary: [
      "BCC：配位数 8、致密度 0.68，常见滑移系为 {110}⟨111⟩。",
      "FCC：配位数 12、致密度 0.74，滑移系为 {111}⟨110⟩，共 4×3=12 个。",
      "HCP：理想刚球模型的配位数为 12、致密度 0.74；温度、轴向比和滑移方式会改变其塑性。"
    ],
    pitfall: "配位数与同种原子最近邻数一致；FCC 的致密度 0.74 不能误写成 0.68。"
  },
  {
    id: "crystal-geometry",
    title: "晶面间距与晶带定律",
    chapter: "第2章 材料中的晶体结构",
    priority: "B",
    keywords: ["晶面间距", "晶带", "晶带定律", "晶带轴", "hu+kv+lw=0"],
    bookPage: 39,
    audioTime: 600,
    audioPage: 2,
    summary: [
      "晶面间距随低指数化而增大，但它不是只由晶面指数决定，还受晶格常数影响。",
      "晶带定律 hu+kv+lw=0 表示晶带轴 [uvw] 与晶带内各晶面 (hkl) 的几何关系。",
      "题目通常先用叉积求晶带轴，再用该式判断某一晶面是否同属一个晶带。"
    ],
    pitfall: "不要把晶向指数与晶面指数混用；判断晶带使用代数式，不必死记所有组合。"
  },
  {
    id: "vacancies",
    title: "点缺陷与平衡空位浓度",
    chapter: "第4章 晶体缺陷",
    priority: "A",
    keywords: ["点缺陷", "空位", "间隙原子", "置换原子", "空位浓度", "热平衡"],
    bookPage: 81,
    bookEnd: 85,
    audioTime: 1030,
    audioPage: 2,
    summary: [
      "点缺陷包括空位、间隙原子及置换原子，会使周围点阵畸变并影响电阻、扩散和强度。",
      "热平衡空位浓度随温度升高而显著增加，满足 cᵥ≈A·exp(−Qᵥ/kT)。",
      "空位是原子迁移的重要载体；辐照或急冷还会造成非平衡空位增加。"
    ],
    pitfall: "温度升高使平衡空位浓度增大；快速冷却会出现过饱和空位，不能把平衡关系当作瞬态关系。"
  },
  {
    id: "dislocations",
    title: "刃型位错、螺型位错与柏氏矢量",
    chapter: "第4章 晶体缺陷",
    priority: "A",
    keywords: ["位错", "刃型位错", "螺型位错", "混合位错", "柏氏矢量", "柏氏回路"],
    bookPage: 86,
    bookEnd: 92,
    audioTime: 1120,
    audioPage: 2,
    summary: [
      "刃型位错：额外半原子面终止于位错线，柏氏矢量 b 与位错线垂直。",
      "螺型位错：原子面绕位错线形成螺旋面，柏氏矢量 b 与位错线平行。",
      "混合位错可分解为刃型和螺型分量；柏氏矢量反映位错引起的点阵畸变和运动方向。"
    ],
    pitfall: "柏氏回路必须在完整晶体中闭合；b 的方向与回路绕行约定有关，刃型 b⊥t、螺型 b∥t。"
  },
  {
    id: "dislocation-motion",
    title: "位错滑移、交滑移与攀移",
    chapter: "第4章 晶体缺陷",
    priority: "A",
    keywords: ["位错滑移", "位错攀移", "滑移面", "交滑移", "位错运动"],
    bookPage: 93,
    bookEnd: 97,
    audioTime: 1220,
    audioPage: 2,
    summary: [
      "滑移是位错沿滑移面运动，属于切应力驱动、通常不伴随质量输运的过程。",
      "攀移是刃型位错离开原滑移面，通过吸收或放出空位改变额外半原子面的高度。",
      "螺型位错可在相交的滑移面间交滑移；刃型位错不能通过交滑移换面。"
    ],
    pitfall: "攀移一般需要热激活，主要发生在较高温度；不能把滑移与攀移等同。"
  },
  {
    id: "cottrell",
    title: "柯氏气团、屈服平台与应变时效",
    chapter: "第4章 晶体缺陷",
    priority: "A",
    keywords: ["柯氏气团", "Cottrell气团", "屈服平台", "屈服现象", "吕德斯带", "应变时效", "固溶强化"],
    bookPage: 103,
    audioTime: 1280,
    audioPage: 2,
    summary: [
      "溶质原子偏聚到位错附近降低弹性能，形成柯氏气团并钉扎位错。",
      "加载初期，脱离气团钉扎需要较高应力；位错脱钉后可在较低应力运动，形成屈服平台。",
      "室温放置后气团重新偏聚，屈服现象恢复，称为应变时效；它对应溶质原子在位错处的扩散。"
    ],
    pitfall: "因果链是“溶质偏聚→钉扎位错→屈服平台→应变时效”，不是位错密度降低造成平台。"
  },
  {
    id: "interfaces",
    title: "表面、晶界与相界",
    chapter: "第4章 晶体缺陷",
    priority: "B",
    keywords: ["界面", "表面", "晶界", "相界", "孪晶界", "亚晶界", "界面能", "晶界偏聚"],
    bookPage: 112,
    bookEnd: 119,
    audioTime: 1350,
    audioPage: 3,
    summary: [
      "界面是面缺陷，界面上原子排列失配、能量较高，并可阻碍位错和晶粒运动。",
      "按结构可分为表面、晶界、亚晶界、孪晶界和相界；特殊界面（如孪晶界）通常能量较低。",
      "溶质原子可在晶界偏聚以降低界面能；晶粒细化、相界和第二相均是重要强化因素。"
    ],
    pitfall: "一般大角晶界能量高于小角晶界；读取具体数值应以教材或题目给出的图表为准。"
  },
  {
    id: "phase-rule",
    title: "相、组元、自由度与相律",
    chapter: "第5章 材料的相结构及相图",
    priority: "A",
    keywords: ["相律", "自由度", "组元", "相", "C-P+1", "相平衡"],
    bookPage: 135,
    bookEnd: 136,
    audioTime: 1420,
    audioPage: 3,
    summary: [
      "组元是形成体系各相的最小独立物质数，相是结构、成分与性质均匀且以界面分开的部分。",
      "恒压条件下，Gibbs 相律写作 f=C−P+1。",
      "二元体系单相区 f=2；二相区 f=1；三相共存时 f=0，温度和三相成分通常被固定。"
    ],
    pitfall: "题目说恒压就必须去掉压力自由度；不要把相数 P 与组元数 C 代反。"
  },
  {
    id: "lever-rule",
    title: "杠杆定律：相组成与组织组成",
    chapter: "第5章 材料的相结构及相图",
    priority: "A",
    keywords: ["杠杆定律", "杠杆", "相组成物", "组织组成物", "合金成分", "相对量"],
    bookPage: 137,
    bookEnd: 139,
    audioTime: 1510,
    audioPage: 3,
    summary: [
      "在两相平衡区，确定总成分点后，以两侧平衡相成分点为杠杆支点。",
      "某一相的量等于“对端点距离 / 杠杆总长度”；两杠杆臂互换时结果取反。",
      "计算室温相组成通常沿室温平衡相端点；计算组织组成量则需把初生相、共晶或共析组织分别作为杠杆端点。"
    ],
    pitfall: "相组成物与组织组成物的基准和端点不同，不能直接把两套百分数混写。"
  },
  {
    id: "binary-reactions",
    title: "匀晶、共晶、包晶与共析相图",
    chapter: "第5章 材料的相结构及相图",
    priority: "A",
    keywords: ["匀晶", "共晶", "包晶", "共析", "二元相图", "反应式"],
    bookPage: 140,
    bookEnd: 156,
    audioTime: 1600,
    audioPage: 3,
    summary: [
      "匀晶：L→α，固液相在相应成分范围内完全互溶。",
      "共晶：L→α+β；包晶：L+α→β；两者都是液相参与的恒温三相反应。",
      "共析：γ→α+β，固态母相同时分解为两个固相；其物相平衡框架与共晶相似，但没有液相。"
    ],
    pitfall: "共晶 L→固+固；包晶 液+固→固；共析 固→固+固，关键是数清反应物和产物。"
  },
  {
    id: "iron-carbon",
    title: "Fe－Fe₃C 相图",
    chapter: "第5章 材料的相结构及相图",
    priority: "A",
    keywords: ["铁碳相图", "Fe-Fe3C", "渗碳体", "奥氏体", "铁素体", "珠光体", "莱氏体", "A1", "ECF"],
    bookPage: 156,
    bookEnd: 171,
    audioTime: 1700,
    audioPage: 3,
    summary: [
      "关键点：S 共析点 0.77%C；C 共晶点 4.3%C；E 点奥氏体最大溶碳 2.11%；P 点铁素体最大溶碳 0.0218%。",
      "关键线：PSK（A₁）为共析线 727℃；ECF 为共晶线 1148℃；ES 为 Acm 线；GS 为 A₃ 线。",
      "典型平衡反应：L₄.₃→γ₂.₁₁+Fe₃C 共晶；γ₀.₇₇→α₀.₀₂₁₈+Fe₃C 共析。",
      "复习顺序：描点线→判合金类型→按温度分区写相变→求组织组成物→再用室温端点求相组成物。"
    ],
    pitfall: "ECF 是 1148℃共晶线，PSK 是 727℃共析线；共晶点 4.3%C 与共析点 0.77%C 最容易混淆。"
  },
  {
    id: "nucleation",
    title: "过冷度、均匀形核与非均匀形核",
    chapter: "第6章 材料的凝固与气相沉积",
    priority: "A",
    keywords: ["凝固", "过冷度", "形核", "均匀形核", "非均匀形核", "形核功", "晶核"],
    bookPage: 212,
    bookEnd: 219,
    audioTime: 1830,
    audioPage: 4,
    summary: [
      "凝固的热力学条件是实际温度低于平衡凝固温度，即存在过冷度 ΔT。",
      "形核时体积自由能下降，界面自由能增加；临界晶核对应二者竞争形成的自由能势垒。",
      "非均匀形核依附固相夹杂、模壁等基底，所需形核功和过冷度通常更小，实际凝固以它为主。"
    ],
    pitfall: "ΔT 增大通常使形核率、长大速度增大，但过大会使组织变细；形核与长大是两个独立环节。"
  },
  {
    id: "growth-ingot",
    title: "晶体生长、成分过冷与铸锭组织",
    chapter: "第6章 材料的凝固与气相沉积",
    priority: "A",
    keywords: ["晶体生长", "成分过冷", "枝晶", "胞状晶", "铸锭三区", "柱状晶", "中心等轴晶", "细化晶粒"],
    bookPage: 220,
    bookEnd: 239,
    audioTime: 1950,
    audioPage: 4,
    summary: [
      "固液界面微观构造与温度梯度共同决定平面状、胞状或枝晶状生长。",
      "溶质再分配使界面前沿实际温度低于局部凝固温度时产生成分过冷；过冷区越宽，枝晶越易发展。",
      "普通铸锭从外到内可分为表层细晶区、柱状晶区和中心等轴晶区。",
      "细化晶粒常用增大过冷、孕育/变质处理、振动或搅拌等，核心是增加有效晶核并抑制晶粒长大。"
    ],
    pitfall: "成分过冷来自溶质造成的局部平衡凝固温度变化，不等同于热过冷度。"
  },
  {
    id: "fick",
    title: "Fick 第一定律与第二定律",
    chapter: "第7章 扩散与固态相变",
    priority: "A",
    keywords: ["Fick第一定律", "Fick第二定律", "扩散", "稳态扩散", "非稳态扩散", "扩散通量"],
    bookPage: 258,
    bookEnd: 262,
    audioTime: 2050,
    audioPage: 4,
    summary: [
      "Fick 第一定律用于稳态：J=−D·∂C/∂x，通量方向与浓度梯度方向相反。",
      "Fick 第二定律由质量守恒导出，描述浓度随时间变化：∂C/∂t=∂(D∂C/∂x)/∂x。",
      "D 恒定时，第二定律可写为 ∂C/∂t=D·∂²C/∂x²，常见于渗碳、均匀化等非稳态问题。"
    ],
    pitfall: "浓度梯度驱动扩散是常见近似；热力学上的普遍驱动力是化学势梯度。"
  },
  {
    id: "diffusion-mechanism",
    title: "扩散机制、短路扩散与柯肯达尔效应",
    chapter: "第7章 扩散与固态相变",
    priority: "A",
    keywords: ["间隙扩散", "置换扩散", "空位机制", "互扩散", "自扩散", "柯肯达尔效应", "短路扩散"],
    bookPage: 263,
    bookEnd: 268,
    audioTime: 2150,
    audioPage: 4,
    summary: [
      "间隙原子主要在晶格间隙间跳动；置换原子多借助空位交换，因此置换扩散的激活能通常更高。",
      "柯肯达尔实验中标记面会移动，表明两组元的本征扩散系数不同，并支持置换扩散的空位机制。",
      "晶界、位错和表面提供快速通道，属于短路扩散；温度越低，短路扩散的相对作用越重要。"
    ],
    pitfall: "标记面移动方向指向扩散较快的组元一侧；若两组元扩散系数相等，标记面不会漂移。"
  },
  {
    id: "diffusion-drive",
    title: "扩散驱动力、影响因素与 Arrhenius 关系",
    chapter: "第7章 扩散与固态相变",
    priority: "A",
    keywords: ["化学势梯度", "扩散驱动力", "激活能", "Arrhenius", "阿伦尼乌斯", "扩散系数", "温度"],
    bookPage: 268,
    bookEnd: 270,
    audioTime: 2250,
    audioPage: 4,
    summary: [
      "扩散的普遍热力学驱动力是化学势梯度；原子由高化学势区域向低化学势区域迁移。",
      "温度、扩散激活能、晶体结构、缺陷密度、原子尺寸与扩散机制都会影响扩散系数或通道。",
      "扩散系数通常满足 D=D₀·exp(−Q/RT)，取对数后 lnD 对 1/T 近似成直线。"
    ],
    pitfall: "扩散不一定使各处浓度相等；存在化学势差或相变驱动力时，原子仍可继续定向迁移。"
  },
  {
    id: "slip-crss",
    title: "滑移系、施密特因子与临界分切应力",
    chapter: "第8章 材料的变形与断裂",
    priority: "A",
    keywords: ["滑移系", "临界分切应力", "CRSS", "施密特因子", "分切应力", "单晶体塑性变形"],
    bookPage: 300,
    bookEnd: 308,
    audioTime: 2350,
    audioPage: 5,
    summary: [
      "滑移系由一个滑移面和一个滑移方向组成；FCC、BCC 和 HCP 的可开动滑移系数量不同。",
      "分切应力 τ=σ·cosφ·cosλ，其中 φ 是拉力轴与滑移面法线的夹角，λ 是与滑移方向的夹角。",
      "当 τ 达到临界分切应力 τc 时开始滑移；取向因子最大的滑移系与载荷达到一定取向关系时更早开动。"
    ],
    pitfall: "cosφ 中的 φ 是滑移面法线夹角，不是滑移面本身与拉力轴夹角。"
  },
  {
    id: "polycrystal",
    title: "多晶体变形与细晶强化",
    chapter: "第8章 材料的变形与断裂",
    priority: "A",
    keywords: ["多晶体", "晶界", "细晶强化", "霍尔佩奇", "Hall-Petch", "晶粒尺寸"],
    bookPage: 309,
    bookEnd: 311,
    audioTime: 2430,
    audioPage: 5,
    summary: [
      "多晶体中各晶粒取向不同，滑移需跨过或协调晶界，晶界会阻碍位错并形成位错塞积。",
      "Hall－Petch 关系 σy=σ₀+kd⁻¹ᐟ²：晶粒越细，屈服强度通常越高。",
      "细晶可使变形更均匀，通常同时改善强度与韧性；它是唯一同时利用晶界强化和改善韧性的常用途径。"
    ],
    pitfall: "Hall－Petch 关系主要描述晶粒尺寸对屈服强度的影响；超细或纳米尺度下可能偏离。"
  },
  {
    id: "strengthening",
    title: "固溶强化、细晶强化、第二相强化与加工硬化",
    chapter: "第8章 材料的变形与断裂",
    priority: "A",
    keywords: ["强化机制", "固溶强化", "细晶强化", "第二相强化", "弥散强化", "析出强化", "加工硬化"],
    bookPage: 311,
    bookEnd: 319,
    audioTime: 2520,
    audioPage: 7,
    summary: [
      "固溶强化：溶质引起点阵畸变并阻碍位错运动。",
      "细晶强化：晶界数量增加、位错运动受阻，Hall－Petch 关系给出尺寸效应。",
      "第二相强化：位错切过或绕过第二相粒子，弥散细、分布均匀时强化显著。",
      "加工硬化：位错密度和交互作用增加，使继续变形需要更高应力。"
    ],
    pitfall: "强化的共同核心是阻碍位错运动，但阻塞原因和工艺处理不同。"
  },
  {
    id: "cold-work",
    title: "冷变形组织、织构、残余应力与加工硬化",
    chapter: "第8章 材料的变形与断裂",
    priority: "A",
    keywords: ["冷变形", "加工硬化", "形变织构", "纤维组织", "残余应力", "位错密度", "塑性"],
    bookPage: 321,
    bookEnd: 323,
    audioTime: 2590,
    audioPage: 5,
    summary: [
      "冷变形使晶粒沿流变方向拉长，形成纤维组织和择优取向的形变织构。",
      "位错密度、亚结构和储存能增加，表现为强度硬度上升、塑性和韧性通常下降。",
      "宏观不均匀变形导致第一类残余应力，晶粒/相间和晶格尺度分别形成第二类、第三类残余应力。"
    ],
    pitfall: "加工硬化不能通过退火中的回复完全消除；充分再结晶退火才能恢复塑性并重新组织晶粒。"
  },
  {
    id: "recovery",
    title: "回复：空位消失、位错重排与内应力降低",
    chapter: "第8章 材料的变形与断裂",
    priority: "A",
    keywords: ["回复", "多边化", "内应力", "冷变形金属", "退火"],
    bookPage: 326,
    bookEnd: 329,
    audioTime: 2640,
    audioPage: 5,
    summary: [
      "回复发生在较低温度，空位迁移并消失，异号位错相消，位错进行重排。",
      "位错重排形成亚晶或多边形化，晶粒外形通常仍保持拉长，显微组织变化不明显。",
      "回复使残余应力显著降低、电阻等性质恢复，但强度下降不大，加工硬化未被根本消除。"
    ],
    pitfall: "回复不生成新的无畸变晶粒；出现新晶粒已进入再结晶阶段。"
  },
  {
    id: "recrystallization",
    title: "再结晶、储存能与晶粒长大",
    chapter: "第8章 材料的变形与断裂",
    priority: "A",
    keywords: ["再结晶", "储存能", "再结晶温度", "临界变形度", "晶粒长大", "冷加工", "热加工"],
    bookPage: 329,
    bookEnd: 334,
    audioTime: 2700,
    audioPage: 6,
    summary: [
      "再结晶是在冷变形金属的形变基体中形成无畸变新晶核并长大，驱动力是储存能。",
      "再结晶不是相变：晶体结构和成分不变，改变的是组织、位错状态和储存能。",
      "工程上常把约 0.4T熔（绝对温度）作为再结晶温度估算；它受变形量、原始晶粒、杂质与第二相、升温速度影响。",
      "变形量存在临界值：过小不易形核，临界变形度附近晶粒反而可能异常粗大。"
    ],
    pitfall: "未变形金属没有足够的形变储存能，加热发生的晶粒长大不叫再结晶；驱动力是储存能，不是“加热”本身。"
  },
  {
    id: "phase-transformation",
    title: "固态相变与马氏体（含 TTT / 贝氏体补充）",
    chapter: "第7章 扩散与固态相变",
    priority: "A",
    keywords: ["TTT曲线", "C曲线", "过冷奥氏体", "珠光体", "贝氏体", "马氏体", "板条马氏体", "片状马氏体"],
    bookPage: 282,
    bookEnd: 296,
    audioTime: 2265,
    audioPage: 4,
    summary: [
      "过冷奥氏体等温转变图呈“C”形：高温形成珠光体，中温形成贝氏体，低温发生马氏体转变。",
      "珠光体是铁素体与渗碳体的片层组织，片间距越小，强度和硬度通常越高；索氏体、屈氏体属于更细的珠光体。",
      "马氏体转变无扩散、具有切变共格、表面浮凸和惯习面，通常转变得不完全；铁基马氏体为体心正方，c/a 随含碳量增大。",
      "板条马氏体低碳、强度韧度配合较好；片状马氏体高碳、硬度高但较脆。"
    ],
    pitfall: "扫描教材第七章明确包含扩散型相变、无扩散相变和马氏体；TTT 曲线、贝氏体属于课堂补充，不能强配某个教材页。"
  },
  {
    id: "polymer",
    title: "高分子链结构、结晶度与力学状态",
    chapter: "第3章 高分子材料的结构",
    priority: "B",
    keywords: ["高分子", "单体", "链节", "构型", "构象", "柔顺性", "结晶度", "Tg", "Tm", "热塑性", "热固性"],
    bookPage: 58,
    bookEnd: 79,
    audioTime: 790,
    audioPage: 2,
    summary: [
      "单体聚合得到聚合物；链节、聚合度和分子量共同描述高分子链的基本结构。",
      "构型通常需要断键才能改变，构象可绕单键旋转；柔顺性取决于链内键和链间作用。",
      "结晶度影响密度、刚度、强度、透光性与软化行为；玻璃化转变对应链段运动解冻。",
      "线形或支化热塑性聚合物可反复熔融成形；交联网络型热固性聚合物成形后通常不再熔融。"
    ],
    pitfall: "录音要求这一部分以“一般了解”为主，优先掌握名词、Tg/Tm、构型/构象和热塑/热固的区别。"
  }
];

export const memoryCards = [
  { id: "m1", topic: "planes", front: "晶面指数三步法", back: "截距 → 取倒数 → 化为互质最小整数比，写为 (hkl)。" },
  { id: "m2", topic: "directions", front: "晶向指数的基本写法和易错点", back: "取晶向坐标并化为最小整数比，写为 [uvw]；原点不落在待求晶向上，负数加横线。" },
  { id: "m3", topic: "hexagonal-index", front: "四轴晶向指数约束", back: "u + v + t = 0；先完成三指数到四指数换算，再化简。" },
  { id: "m4", topic: "crystal-structures", front: "BCC / FCC / HCP 的配位数与致密度", back: "BCC：8、0.68；FCC：12、0.74；HCP：12、0.74（理想刚球模型）。" },
  { id: "m5", topic: "vacancies", front: "平衡空位浓度如何随温度变化", back: "温度升高，热平衡空位浓度按指数规律显著增大。" },
  { id: "m6", topic: "dislocations", front: "刃型和螺型的柏氏矢量与位错线关系", back: "刃型 b⊥位错线；螺型 b∥位错线；混合位错含两种分量。" },
  { id: "m7", topic: "dislocation-motion", front: "滑移与攀移的区别", back: "滑移沿滑移面进行；攀移是刃型位错通过吸收/放出空位离开滑移面。" },
  { id: "m8", topic: "cottrell", front: "柯氏气团到应变时效的因果链", back: "溶质偏聚 → 钉扎位错 → 脱钉形成屈服平台 → 停放后重新偏聚产生应变时效。" },
  { id: "m9", topic: "phase-rule", front: "恒压相律", back: "f = C − P + 1；二元单相区最大自由度为 2。" },
  { id: "m10", topic: "lever-rule", front: "杠杆定律求某相相对量", back: "该相等（对侧杠杆臂 ÷ 杠杆总长度）；两端摩尔或质量组成须与所求量基准一致。" },
  { id: "m11", topic: "binary-reactions", front: "共晶、包晶、共析反应式", back: "共晶 L→α+β；包晶 L+α→β；共析 γ→α+β。" },
  { id: "m12", topic: "iron-carbon", front: "Fe－Fe₃C 五个数字坐标", back: "S=0.77%C、727℃；C=4.3%C、1148℃；E=2.11%C；P=0.0218%C；A₁=PSK。" },
  { id: "m13", topic: "nucleation", front: "为什么实际凝固主要是非均匀形核", back: "外来基底降低形核界面能势垒，所需形核功和过冷度更小。" },
  { id: "m14", topic: "growth-ingot", front: "普通铸锭三区（由表及里）", back: "表层细晶区 → 柱状晶区 → 中心等轴晶区。" },
  { id: "m15", topic: "fick", front: "Fick 第一、第二定律各处理什么", back: "第一定律处理稳态通量与浓度梯度；第二定律处理浓度随时间的非稳态演化。" },
  { id: "m16", topic: "diffusion-mechanism", front: "柯肯达尔效应证明了什么", back: "互扩散中两组元扩散速率不同、标记面移动；支持置换扩散的空位机制。" },
  { id: "m17", topic: "diffusion-drive", front: "扩散的普遍热力学驱动力", back: "化学势梯度；浓度梯度只是常见、简化条件下的近似。" },
  { id: "m18", topic: "slip-crss", front: "分切应力公式及角度", back: "τ=σ·cosφ·cosλ；φ 是拉力轴与滑移面法线夹角，λ 是与滑移方向夹角。" },
  { id: "m19", topic: "polycrystal", front: "细晶强化的基本关系", back: "Hall－Petch：σy=σ₀+kd⁻¹ᐟ²，d 减小屈服强度通常提高。" },
  { id: "m20", topic: "cold-work", front: "冷变形后组织与性能的五个关键词", back: "晶粒拉长/纤维组织、形变织构、位错密度升高、残余应力、加工硬化。" },
  { id: "m21", topic: "recovery", front: "回复后为什么强度下降不大", back: "回复主要消除空位并使位错重排/异号相消；晶粒仍为拉长状态，位错密度仍较高。" },
  { id: "m22", topic: "recrystallization", front: "再结晶的驱动力、前提和本质", back: "驱动力是冷变形储存能；前提是存在形变储存能；本质是组织与缺陷状态改变，不是相变。" },
  { id: "m23", topic: "phase-transformation", front: "马氏体转变的五个关键词", back: "无扩散、切变共格、表面浮凸、惯习面、转变通常不完全；铁基马氏体为体心正方。" },
  { id: "m24", topic: "polymer", front: "构型与构象有什么不同", back: "构型通常需断键才能改变；构象可通过单键内旋转改变。Tg 对应链段运动解冻，Tm 是熔融转变温度。" }
];

export const questions = [
  { id: "q1", topic: "planes", type: "single", prompt: "确定晶面指数时，正确的操作顺序是：", options: ["截距→取倒数→化简", "坐标→叉积→取平方", "取倒数→找截距→化简", "解出晶面间距后直接编号"], answer: [0], explain: "晶面指数先求三轴截距，再取倒数并化为互质最小整数比。" },
  { id: "q2", topic: "directions", type: "single", prompt: "晶向指数写作 [11̄0]，其中 1 上方的横线表示：", options: ["该晶向必须周期重复", "对应坐标为负数", "该数字取倒数", "这是四指数体系"], answer: [1], explain: "负号标在对应指数上方，表示该坐标分量为负。" },
  { id: "q3", topic: "hexagonal-index", type: "single", prompt: "六方晶系四轴晶向指数 u、v、t、w 必须满足：", options: ["u+v+t+w=0", "u+v+t=0", "u−v+t=0", "u=v=t"], answer: [1], explain: "前三个基轴相差 120°，其矢量和为零，因此 u+v+t=0。" },
  { id: "q4", topic: "crystal-structures", type: "single", prompt: "下列结构与配位数对应正确的是：", options: ["BCC—12", "FCC—8", "HCP—12", "三者的配位数都是 8"], answer: [2], explain: "BCC、FCC、HCP 的配位数依次为 8、12、12。" },
  { id: "q5", topic: "crystal-structures", type: "single", prompt: "FCC 晶体最常见、共 12 个的滑移系是：", options: ["{110}⟨111⟩", "{111}⟨110⟩", "{0001}⟨112̄0⟩", "{100}⟨010⟩"], answer: [1], explain: "FCC 有 4 个 {111} 面，每个面有 3 个 ⟨110⟩ 方向，共 12 个滑移系。" },
  { id: "q6", topic: "vacancies", type: "judgment", prompt: "达到热平衡时，温度升高通常会使金属中的平衡空位浓度增大。", options: ["正确", "错误"], answer: [0], explain: "空位形成自由能随温度按指数规律降低，因此平衡空位浓度随温度升高而显著增大。" },
  { id: "q7", topic: "dislocations", type: "multiple", prompt: "关于柏氏矢量 b 与位错线切线 t 的关系，正确的是：", options: ["刃型位错 b⊥t", "螺型位错 b∥t", "混合位错可分解为刃型和螺型分量", "任何位错都满足 b∥t"], answer: [0, 1, 2], explain: "刃型垂直、螺型平行；混合位错的一般形式为 b=bₑ+bₛ。" },
  { id: "q8", topic: "dislocation-motion", type: "single", prompt: "刃型位错通过吸收或放出空位离开原滑移面的运动称为：", options: ["交滑移", "双交滑移", "攀移", "单滑移"], answer: [2], explain: "离开滑移面的垂直运动是攀移，通常需要热激活。" },
  { id: "q9", topic: "cottrell", type: "single", prompt: "低碳钢出现明显屈服平台，最相关的机制是：", options: ["溶质原子形成柯氏气团并钉扎位错", "再结晶使晶粒突然长大", "相界完全不阻碍位错", "第二相全部溶解"], answer: [0], explain: "位错先需较大应力脱离气团钉扎，脱钉后可较快运动，形成上下屈服点和屈服平台。" },
  { id: "q10", topic: "cottrell", type: "judgment", prompt: "应变时效与柯氏气团有关：停放后溶质重新偏聚，可使已出现屈服平台的钢材再次出现屈服现象。", options: ["正确", "错误"], answer: [0], explain: "这正是不连续屈服的可逆恢复过程。" },
  { id: "q11", topic: "phase-rule", type: "single", prompt: "恒压条件下，二元两相平衡体系最多有几个自由度？", options: ["0", "1", "2", "3"], answer: [1], explain: "f=C−P+1=2−2+1=1。" },
  { id: "q12", topic: "lever-rule", type: "single", prompt: "合金总成分为 C₀，两平衡相成分为 C₁、C₂（C₁<C₀<C₂）。相 1 的质量分数为：", options: ["(C₀−C₁)/(C₂−C₁)", "(C₂−C₀)/(C₂−C₁)", "(C₂+C₀)/(C₂−C₁)", "(C₂−C₁)/(C₂−C₀)"], answer: [1], explain: "相 1 的量与它到总成分点的距离无关，而由对侧杠杆臂 (C₂−C₀) 给出。" },
  { id: "q13", topic: "binary-reactions", type: "single", prompt: "恒温包晶反应的反应式是：", options: ["L→α+β", "L+α→β", "γ→α+β", "α→β+γ"], answer: [1], explain: "包晶是液相与一个固相反应生成另一个固相。" },
  { id: "q14", topic: "iron-carbon", type: "single", prompt: "Fe－Fe₃C 相图中 A₁ 线是：", options: ["GS 线，727℃", "PSK 线，727℃", "ECF 线，1148℃", "ES 线，1148℃"], answer: [1], explain: "A₁ 是共析温度线，即 PSK 线，为 727℃。" },
  { id: "q15", topic: "iron-carbon", type: "single", prompt: "共晶点 C 的成分及其反应是：", options: ["0.77%C，γ→α+Fe₃C", "2.11%C，δ→γ", "4.3%C，L→γ+Fe₃C", "0.0218%C，α→γ"], answer: [2], explain: "C 点是 4.3%C 的共晶点，1148℃发生 L→γ+Fe₃C。" },
  { id: "q16", topic: "iron-carbon", type: "multiple", prompt: "关于 Fe－Fe₃C 相图关键数值，正确的是：", options: ["S 点为 0.77%C", "E 点奥氏体最大含碳量为 2.11%", "P 点铁素体最大含碳量为 0.0218%", "ECF 共晶线温度为 727℃"], answer: [0, 1, 2], explain: "ECF 是 1148℃共晶线；727℃是 PSK 共析线。" },
  { id: "q17", topic: "nucleation", type: "single", prompt: "实际凝固常以非均匀形核为主，主要原因是：", options: ["不需要过冷度", "外来基底降低了形核功", "液相中不存在原子扩散", "体积自由能不再变化"], answer: [1], explain: "外来质点、模壁等基底可降低形成晶核所需的界面能势垒。" },
  { id: "q18", topic: "growth-ingot", type: "single", prompt: "普通铸锭从外到内的典型组织顺序是：", options: ["中心等轴晶→柱状晶→表层细晶", "表层细晶→柱状晶→中心等轴晶", "柱状晶→中心等轴晶→表层细晶", "三区位置完全随机"], answer: [1], explain: "模壁激冷形成表层细晶，定向散热促进柱状晶，中心最后凝固并形成等轴晶。" },
  { id: "q19", topic: "growth-ingot", type: "judgment", prompt: "成分过冷是由溶质再分配改变界面前沿局部平衡凝固温度而产生的。", options: ["正确", "错误"], answer: [0], explain: "实际温度分布与局部平衡凝固温度之差可形成成分过冷。" },
  { id: "q20", topic: "fick", type: "single", prompt: "Fick 第一定律 J=−D(∂C/∂x) 最直接适用于：", options: ["任意浓度随时间剧烈变化的体系", "稳态一维扩散", "固态相变界面跳跃", "无浓度梯度的扩散"], answer: [1], explain: "Fick 第一定律给出稳态浓度场下的扩散通量。" },
  { id: "q21", topic: "diffusion-mechanism", type: "single", prompt: "柯肯达尔效应中，标记面移动说明：", options: ["两组元扩散系数完全相同", "两组元本征扩散系数不同", "扩散只在表面发生", "互扩散不涉及空位"], answer: [1], explain: "扩散净空位流使标记面漂向扩散较快的组元一侧。" },
  { id: "q22", topic: "diffusion-mechanism", type: "multiple", prompt: "下列属于短路扩散通道的是：", options: ["晶界", "位错", "表面", "理想点阵内部唯一通道"], answer: [0, 1, 2], explain: "晶界、位错和表面原子排列较疏松，是扩散的快速通道。" },
  { id: "q23", topic: "diffusion-drive", type: "single", prompt: "从热力学看，扩散的普遍驱动力是：", options: ["温度梯度本身", "化学势梯度", "晶粒颜色差异", "外加声音"], answer: [1], explain: "原子由较高化学势处向较低化学势处迁移；化学势包含浓度、温度和相互作用影响。" },
  { id: "q24", topic: "slip-crss", type: "single", prompt: "单晶拉伸施密特分切应力公式 τ=σ·cosφ·cosλ 中，φ 是：", options: ["拉力轴与滑移方向的夹角", "滑移方向与滑移面的夹角", "拉力轴与滑移面法线的夹角", "任意两个晶格轴夹角"], answer: [2], explain: "φ 为载荷轴与滑移面法线夹角，λ 为载荷轴与滑移方向夹角。" },
  { id: "q25", topic: "slip-crss", type: "single", prompt: "当某一滑移系上的分切应力达到临界分切应力 τc 时，将发生：", options: ["该滑移系具备开动条件，滑移可能发生", "所有晶粒同时断裂", "晶体结构立即改变", "位错全部攀移"], answer: [0], explain: "CRSS 是滑移开动的必要条件，还需考虑位错源、界面等实际因素。" },
  { id: "q26", topic: "polycrystal", type: "single", prompt: "Hall－Petch 关系 σy=σ₀+kd⁻¹ᐟ² 表明，在一定范围内：", options: ["晶粒越粗，屈服强度越高", "晶粒越细，屈服强度越高", "强度与晶粒尺寸无关", "只有单晶才能细晶强化"], answer: [1], explain: "d 减小使 d⁻¹ᐟ² 增大，屈服强度提高。" },
  { id: "q27", topic: "strengthening", type: "multiple", prompt: "下列属于常用金属强化机制的是：", options: ["固溶强化", "细晶强化", "第二相强化", "加工硬化"], answer: [0, 1, 2, 3], explain: "四者均通过不同方式阻碍位错运动或提高有效流动应力。" },
  { id: "q28", topic: "cold-work", type: "judgment", prompt: "冷变形通常使材料强度、硬度升高，塑性和韧性下降。", options: ["正确", "错误"], answer: [0], explain: "位错密度和交互作用增加形成加工硬化，继续塑性变形的能力下降。" },
  { id: "q29", topic: "recovery", type: "single", prompt: "回复阶段的典型组织变化是：", options: ["生成大量无畸变等轴新晶粒", "空位消失、位错重排形成亚晶", "所有晶粒瞬间熔化", "形成标准铸态柱状晶"], answer: [1], explain: "回复不形成再结晶新晶粒，主要发生空位迁移、异号位错相消和亚结构形成。" },
  { id: "q30", topic: "recrystallization", type: "judgment", prompt: "再结晶会使材料的晶体结构发生改变，因此属于固态相变。", options: ["正确", "错误"], answer: [1], explain: "再结晶前后晶体结构和化学成分不变，只改变组织与缺陷状态，不是相变。" },
  { id: "q31", topic: "recrystallization", type: "single", prompt: "冷变形金属再结晶的主要驱动力是：", options: ["加热提供的全部热能", "形变储存能", "表面张力", "重力"], answer: [1], explain: "加热提供热激活条件，驱动力是冷变形留下的点阵畸变和缺陷储存能。" },
  { id: "q32", topic: "recrystallization", type: "multiple", prompt: "下列会影响再结晶温度或进程的是：", options: ["冷变形量", "原始晶粒大小", "杂质与第二相", "加热速度"], answer: [0, 1, 2, 3], explain: "这些都通过储存能、晶界迁移和形核/长大条件影响再结晶。" },
  { id: "q33", topic: "phase-transformation", type: "multiple", prompt: "马氏体转变的典型特征包括：", options: ["无扩散", "切变共格", "可产生表面浮凸", "具有特定惯习面"], answer: [0, 1, 2, 3], explain: "这些是课程录音特别强调的马氏体转变特征；转变通常还不完全。" },
  { id: "q34", topic: "phase-transformation", type: "single", prompt: "一般随着碳含量增加，铁基马氏体的 c/a 轴比及组织特征表现为：", options: ["c/a 增大，高碳时易形成片状马氏体", "c/a 减小并变成面心立方", "c/a 不变且始终为板条状", "c/a 与含碳量无关"], answer: [0], explain: "碳溶入使马氏体正方度 c/a 增大；低碳多为板条马氏体，高碳多为片状马氏体。" },
  { id: "q35", topic: "phase-transformation", type: "single", prompt: "关于上、下贝氏体的常见比较，正确的是：", options: ["上贝氏体强度通常高于下贝氏体", "下贝氏体通常具有较好的强韧性配合", "两者都与成分和温度无关", "贝氏体是铸造缺陷名称"], answer: [1], explain: "下贝氏体碳化物分布和亚结构使其通常具有较好的强韧性配合，但具体值取决于钢种与处理制度。" },
  { id: "q36", topic: "polymer", type: "single", prompt: "高分子构象与构型的区别是：", options: ["构象必须断键才能改变，构型靠旋转", "构型通常需断键才能改变，构象可绕单键旋转改变", "二者总是完全相同", "二者都只由温度决定"], answer: [1], explain: "构型是较固定的连接/空间构型；构象可通过内旋转变化。" },
  { id: "q37", topic: "polymer", type: "judgment", prompt: "热固性树脂一旦形成足够交联网络，通常不能像热塑性塑料那样反复熔融成形。", options: ["正确", "错误"], answer: [0], explain: "交联限制分子链整体运动，受热到很高温度可能分解而非重新熔融流动。" },
  { id: "q38", topic: "interfaces", type: "single", prompt: "关于晶界强化作用，下列说法更准确的是：", options: ["晶界透明，不能阻碍位错", "晶界可阻碍位错运动，细化晶粒可提高屈服强度", "只有相界才存在界面能", "晶界越多强度一定越低"], answer: [1], explain: "晶界阻碍位错并影响协调变形，Hall－Petch 关系描述了细晶强化。" }
];

export const planDays = [
  { day: 1, title: "晶体结构 + 位错", focus: "默写三类晶体结构；练晶面和晶向指数；画刃型/螺型位错，串起柯氏气团与屈服平台。", minutes: 150, tags: ["crystal-structures", "directions", "planes", "dislocations", "cottrell"] },
  { day: 2, title: "相图 + 铁碳相图", focus: "练相律和杠杆定律；空手画 Fe－Fe₃C 关键点线；写三种恒温反应；做室温组织题。", minutes: 180, tags: ["phase-rule", "lever-rule", "binary-reactions", "iron-carbon"] },
  { day: 3, title: "凝固 + 扩散", focus: "整理过冷、形核与长大；默写 Fick 两定律、柯肯达尔效应、驱动力和短路扩散。", minutes: 150, tags: ["nucleation", "growth-ingot", "fick", "diffusion-mechanism", "diffusion-drive"] },
  { day: 4, title: "塑性变形 + 强化", focus: "计算施密特因子；比较四种强化；说明加工硬化、屈服平台、吕德斯带和织构。", minutes: 150, tags: ["slip-crss", "polycrystal", "strengthening", "cold-work"] },
  { day: 5, title: "回复再结晶 + 固态相变", focus: "区分回复/再结晶/晶粒长大；说明储存能和再结晶温度；对比珠光体、贝氏体、马氏体。", minutes: 150, tags: ["recovery", "recrystallization", "phase-transformation"] },
  { day: 6, title: "作业回炉 + 模拟", focus: "优先重做前五章作业和课堂例题；只回看错题、A 级清单与铁碳相图，不追偏题。", minutes: 150, tags: ["iron-carbon", "recrystallization", "phase-transformation"] }
];

export const sourceLinks = {
  book: "./assets/books/shideke-material-science-3e.pdf",
  audio: "./assets/audio/class-recording.m4a",
  highlights: "./assets/docs/audio-highlights.pdf",
  exam: "./assets/docs/exam-with-answers.pdf",
  lectures: {
    1: "./assets/docs/lecture-1.pdf",
    2: "./assets/docs/lecture-2.pdf",
    3: "./assets/docs/lecture-3.pdf",
    4: "./assets/docs/lecture-4.pdf",
    5: "./assets/docs/lecture-5.pdf"
  }
};
