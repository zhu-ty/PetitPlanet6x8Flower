window.STARSEA_DATA = {
  version: 1,
  regions: {
    hx: {
      key: "hx",
      name: "禾夏 H83",
      short: "禾夏",
      color: "#d9a441",
      trees: "苹果树、银杏树、李树、竹子、杜鹃花丛、栀子花丛",
      fruits: "苹果、李子、大蒜、竹笋",
      set: "麦田拾穗（12 件）",
      map: "assets/map-hx.webp"
    },
    tf: {
      key: "tf",
      name: "塔法 T31",
      short: "塔法",
      color: "#d1745b",
      trees: "牛油果树、芒果树、猴面包木、龙血树、沙漠玫瑰丛、鹤望兰丛、仙人掌",
      fruits: "牛油果、芒果、火龙果、仙人掌果",
      set: "向日葵（12 件）",
      map: "assets/map-tf.webp"
    },
    mx: {
      key: "mx",
      name: "沐雪季 H84",
      short: "沐雪",
      color: "#6f9bd1",
      trees: "苹果树、南天竹丛、迎客松、杉树、李树",
      fruits: "苹果、李子、蓝莓",
      set: "挂画（8 张创想卡）",
      map: "assets/map-mx.webp"
    }
  },
  // card = 该岛一次性丰饶宝箱里的创想卡；null = 宝箱没有创想卡（只给花种）
  // flower = 星海花（普通状态）；flowerRich / flowerAbund = 丰富 / 丰饶 时才会长的花色；玩法岛为空
  // tree = 树/作物；bio/rich = 普通与丰富丰饶时的生物数量；seeds/seedType = 花种
  islands: [
    { id: "hx-1", region: "hx", no: 1, name: "湖心屿", type: "河鱼", deep: false, card: "拾穗阳伞", flower: "", flowerAbund: "青小丽花", tree: "苹果树", bio: "5 河鱼", rich: "7 河鱼", seeds: "青风铃草", seedType: "single" },
    { id: "hx-2", region: "hx", no: 2, name: "秋风屿", type: "特产", deep: false, card: "拾穗麦草地板", flower: "无", tree: "银杏树、栀子花丛", bio: "5 虫", rich: "5 虫", seeds: "三色小丽花", seedType: "tri" },
    { id: "hx-3", region: "hx", no: 3, name: "灰矿屿", type: "矿石", deep: false, card: "拾穗方桌", flower: "白风铃草 ×3", flowerRich: "青风铃草", flowerAbund: "黄风铃草", tree: "苹果树", bio: "2 虫", rich: "0 虫", seeds: "青紫罗兰", seedType: "single" },
    { id: "hx-4", region: "hx", no: 4, name: "双滩屿", type: "赶海", deep: false, card: "拾穗黄昏秋千", flower: "黄小丽花 ×3", flowerRich: "橙小丽花", flowerAbund: "青小丽花", tree: "李子树", bio: "5 海鲜", rich: "7 海鲜", seeds: "橙小丽花", seedType: "single", note: "地图上标为「心海」，表格与 BWIKI 都写作双滩屿" },
    { id: "hx-5", region: "hx", no: 5, name: "竹夜屿", type: "特产", deep: false, card: "拾穗心形挂饰", flower: "无", tree: "竹子、杜鹃花丛", bio: "2 虫 + 3 河鱼", rich: "2 虫 + 3 河鱼", seeds: "青小丽花", seedType: "single" },
    { id: "hx-6", region: "hx", no: 6, name: "蒜园屿", type: "作物", deep: false, card: "拾穗麦草桶", flower: "白风铃草 ×3", flowerRich: "青风铃草", flowerAbund: "黄风铃草", tree: "苹果树、大蒜", bio: "5 河鱼", rich: "5 河鱼", seeds: "三色风铃草", seedType: "tri" },
    { id: "hx-7", region: "hx", no: 7, name: "篝夜屿", type: "海鱼", deep: false, card: "拾穗麦草垛", flower: "紫罗兰 ×3", flowerRich: "粉紫罗兰", flowerAbund: "青紫罗兰", tree: "苹果树", bio: "5 海鱼", rich: "7 海鱼", seeds: "黄小丽花", seedType: "single" },
    { id: "hx-8", region: "hx", no: 8, name: "海滨屿", type: "昆虫", deep: false, card: "拾穗黄昏墙纸", flower: "黄小丽花 ×3", flowerRich: "橙小丽花", flowerAbund: "青小丽花", tree: "苹果树", bio: "5 虫", rich: "7 虫", seeds: "黄风铃草", seedType: "single" },
    { id: "hx-9", region: "hx", no: 9, name: "水车屿", type: "河海鱼", deep: true, card: "拾穗长椅", flower: "白风铃草 ×6", flowerRich: "青风铃草", flowerAbund: "黄风铃草", tree: "苹果树", bio: "2 河鱼 + 3 海鱼", rich: "2 河鱼 + 5 海鱼", seeds: "粉紫罗兰", seedType: "single" },
    { id: "hx-10", region: "hx", no: 10, name: "礁石屿", type: "赶海", deep: true, card: "拾穗路灯", flower: "紫罗兰 ×3", flowerRich: "粉紫罗兰", flowerAbund: "青紫罗兰", tree: "苹果树", bio: "5 海鲜", rich: "7 海鲜", seeds: "白风铃草", seedType: "single" },
    { id: "hx-11", region: "hx", no: 11, name: "小屋屿", type: "昆虫", deep: true, card: "拾穗椅", flower: "紫罗兰 ×3", flowerRich: "粉紫罗兰", flowerAbund: "青紫罗兰", tree: "李子树", bio: "5 虫", rich: "7 虫", seeds: "紫罗兰", seedType: "single" },
    { id: "hx-12", region: "hx", no: 12, name: "花园之屿", type: "玩法", deep: true, card: "拾穗麦草围栏", flower: "无", tree: "苹果树、李子树", bio: "7 虫", rich: "无丰富丰饶", seeds: "三色紫罗兰", seedType: "tri" },

    { id: "tf-1", region: "tf", no: 1, name: "夜岸屿", type: "特产", deep: false, card: "向日葵躺椅", flower: "白大花马齿苋 ×3", flowerRich: "紫大花马齿苋", flowerAbund: "黄大花马齿苋", tree: "龙血树", bio: "3 虫 + 2 河鱼", rich: "3 虫 + 2 河鱼", seeds: "三色马齿苋", seedType: "tri" },
    { id: "tf-2", region: "tf", no: 2, name: "矿谷屿", type: "矿石", deep: false, card: "向日葵水井", flower: "白大花马齿苋 ×3", flowerRich: "紫大花马齿苋", flowerAbund: "黄大花马齿苋", tree: "芒果树", bio: "2 虫", rich: "0 虫", seeds: "紫百子莲", seedType: "single" },
    { id: "tf-3", region: "tf", no: 3, name: "掌刺屿", type: "特产", deep: false, card: "向日葵遮阳伞", flower: "橙美人蕉 ×3", flowerRich: "黄美人蕉", flowerAbund: "红美人蕉", tree: "仙人掌、芒果树", bio: "3 虫 + 2 河鱼", rich: "3 虫 + 2 河鱼", seeds: "红美人蕉", seedType: "single" },
    { id: "tf-4", region: "tf", no: 4, name: "栅栏屿", type: "昆虫", deep: false, card: "向日葵茶几", flower: "无", tree: "芒果树、牛油果树、鹤望兰丛", bio: "5 虫 + 螳螂", rich: "7 虫 + 螳螂", seeds: "蓝百子莲", seedType: "single" },
    { id: "tf-5", region: "tf", no: 5, name: "高瀑屿", type: "河鱼", deep: false, card: "向日葵砖火炉", flower: "橙美人蕉 ×3", flowerRich: "黄美人蕉", flowerAbund: "红美人蕉", tree: "芒果树", bio: "5 河鱼", rich: "7 河鱼", seeds: "橙美人蕉", seedType: "single" },
    { id: "tf-6", region: "tf", no: 6, name: "小罐屿", type: "河海鱼", deep: false, card: "向日葵路灯", flower: "白大花马齿苋 ×3", flowerRich: "紫大花马齿苋", flowerAbund: "黄大花马齿苋", tree: "牛油果树", bio: "2 河鱼 + 3 海鱼", rich: "2 河鱼 + 5 海鱼", seeds: "黄马齿苋", seedType: "single" },
    { id: "tf-7", region: "tf", no: 7, name: "港岸屿", type: "海鱼", deep: false, card: "向日葵拱门", flower: "蓝百子莲 ×3", flowerRich: "紫百子莲", flowerAbund: "白百子莲", tree: "牛油果树", bio: "5 海鱼", rich: "7 海鱼", seeds: "白百子莲", seedType: "single" },
    { id: "tf-8", region: "tf", no: 8, name: "果园屿", type: "作物", deep: false, card: "向日葵花砖水池", flower: "无", tree: "火龙果、沙漠玫瑰、牛油果树", bio: "2 虫 + 3 河鱼", rich: "2 虫 + 3 河鱼", seeds: "三色美人蕉", seedType: "tri" },
    { id: "tf-9", region: "tf", no: 9, name: "蓝洞屿", type: "赶海", deep: true, card: "向日葵流水池", flower: "蓝百子莲 ×3", flowerRich: "紫百子莲", flowerAbund: "白百子莲", tree: "牛油果树", bio: "5 海鲜", rich: "7 海鲜", seeds: "紫马齿苋", seedType: "single" },
    { id: "tf-10", region: "tf", no: 10, name: "夜虫屿", type: "昆虫", deep: true, card: "向日葵编织吊椅", flower: "蓝百子莲 ×3", flowerRich: "紫百子莲", flowerAbund: "白百子莲", tree: "芒果树、牛油果树", bio: "5 虫", rich: "7 虫", seeds: "黄美人蕉", seedType: "single" },
    { id: "tf-11", region: "tf", no: 11, name: "夜市屿", type: "赶海", deep: true, card: "向日葵双耳陶罐", flower: "橙美人蕉 ×3", flowerRich: "黄美人蕉", flowerAbund: "红美人蕉", tree: "芒果树、牛油果树", bio: "5 海鲜", rich: "7 海鲜", seeds: "白马齿苋", seedType: "single" },
    { id: "tf-12", region: "tf", no: 12, name: "陶罐之屿", type: "玩法", deep: true, card: "向日葵彩绘陶罐", flower: "白百子莲 ×2、蓝百子莲、橙美人蕉 ×2、紫大花马齿苋", tree: "牛油果树", bio: "7 河鱼", rich: "无丰富丰饶", seeds: "三色百子莲", seedType: "tri" },

    { id: "mx-1", region: "mx", no: 1, name: "雪矿屿", type: "矿石", deep: false, card: "紫罗兰挂画", flower: "紫罗兰 ×3", flowerRich: "粉紫罗兰", flowerAbund: "青紫罗兰", tree: "杉树", bio: "2 虫", rich: "7 矿 / 0 虫", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-2", region: "mx", no: 2, name: "雪莓屿", type: "作物", deep: false, card: "黄小丽花挂画", flower: "白冰凌花 ×4", flowerRich: "红冰凌花", flowerAbund: "橙冰凌花", tree: "蓝莓、李子树", bio: "4 虫 + 1 河鱼", rich: "4 虫 + 1 河鱼", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-3", region: "mx", no: 3, name: "田园屿", type: "昆虫", deep: false, card: "青风铃草挂画", flower: "白风铃草 ×3", flowerRich: "青风铃草", flowerAbund: "黄风铃草", tree: "李子树", bio: "5 虫", rich: "7 虫", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-4", region: "mx", no: 4, name: "雪泉屿", type: "特产", deep: false, card: null, flower: "白风铃草 ×3", flowerRich: "青风铃草", flowerAbund: "黄风铃草", tree: "迎客松", bio: "2 虫 + 3 河鱼", rich: "2 虫 + 3 河鱼", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-5", region: "mx", no: 5, name: "路之屿", type: "海鱼", deep: false, card: "白风铃草挂画", flower: "白冰凌花 ×3", flowerRich: "红冰凌花", flowerAbund: "橙冰凌花", tree: "苹果树", bio: "5 海鱼", rich: "7 海鱼", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-6", region: "mx", no: 6, name: "小湖屿", type: "河鱼", deep: false, card: "粉月季挂画", flower: "黄小丽花 ×3", flowerRich: "橙小丽花", flowerAbund: "青小丽花", tree: "苹果树", bio: "5 河鱼", rich: "7 河鱼", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-7", region: "mx", no: 7, name: "松泉屿", type: "特产", deep: false, card: null, flower: "白冰凌花 ×3", flowerRich: "红冰凌花", flowerAbund: "橙冰凌花", tree: "迎客松", bio: "2 虫 + 3 河鱼", rich: "2 虫 + 3 河鱼", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-8", region: "mx", no: 8, name: "海滩屿", type: "赶海", deep: false, card: "琉璃小灰蝶挂画", flower: "白冰凌花 ×3", flowerRich: "红冰凌花", flowerAbund: "橙冰凌花", tree: "苹果树", bio: "5 海鲜", rich: "7 海鲜", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-9", region: "mx", no: 9, name: "雪涛屿", type: "河海鱼", deep: true, card: "青带凤蝶挂画", flower: "白冰凌花 ×3", flowerRich: "红冰凌花", flowerAbund: "橙冰凌花", tree: "杉树", bio: "2 河鱼 + 3 海鱼", rich: "2 河鱼 + 5 海鱼", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-10", region: "mx", no: 10, name: "雪原屿", type: "昆虫", deep: true, card: null, flower: "白冰凌花 ×4", flowerRich: "红冰凌花", flowerAbund: "橙冰凌花", tree: "苹果树", bio: "5 虫", rich: "7 虫", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-11", region: "mx", no: 11, name: "龙虾屿", type: "赶海", deep: true, card: "报喜斑粉蝶挂画", flower: "紫罗兰 ×4", flowerRich: "粉紫罗兰", flowerAbund: "青紫罗兰", tree: "苹果树", bio: "5 海鲜", rich: "7 海鲜", seeds: "白/红冰凌花", seedType: "special" },
    { id: "mx-12", region: "mx", no: 12, name: "雪栈之屿", type: "玩法", deep: true, card: null, flower: "黄小丽花 ×5", tree: "苹果树", bio: "5 虫 + 2 河鱼", rich: "无丰富丰饶", seeds: "白/红冰凌花", seedType: "special", note: "地图标为「12 雪栈（三星）」：本岛有 3 颗旅行漂流星" }
  ],

  routes: [
    {
      region: "mx",
      title: "沐雪季",
      lines: [
        "需求某一类生物图鉴时，优先找「丰富 / 丰饶」时能刷出 7 个生物的岛。",
        "昆虫：3 号田园 / 10 号雪原",
        "海鱼：5 号路之",
        "河鱼：6 号小湖",
        "海鲜：8 号海滩 / 11 号龙虾",
        "1、2、4、7 号的丰富丰饶没有 7 生物。"
      ]
    },
    {
      region: "hx",
      title: "禾夏",
      lines: [
        "河鱼：先去 5 号竹夜刷出费氏舌鳎（唯一获取途径），刷出后还缺河鱼就去 1 号湖心。",
        "昆虫：8 号海滨。",
        "海鲜：4 号双滩；缺少太阳海星可寄售架解锁或去 10 号礁石。",
        "海鱼：7 号篝夜。"
      ]
    },
    {
      region: "tf",
      title: "塔法",
      lines: [
        "先开初始 8 岛解锁进阶岛屿。",
        "河鱼：6 号小罐刷出草绳恐龙鱼后，再去 5 号高瀑刷满河鱼图鉴。",
        "海鱼：角鳎可在 6 号小罐刷或寄售架解锁。",
        "接着去 7 号港岸刷海鱼图鉴。",
        "昆虫：10 号夜虫；海鲜：11 号夜市。"
      ]
    }
  ],

  exclusives: [
    { region: "hx", category: "海鲜", name: "太阳海星", where: "10 号 礁石屿" },
    { region: "hx", category: "海鲜", name: "密毛龙虾", where: "4 号 双滩屿" },
    { region: "hx", category: "河鱼", name: "费氏舌鳎", where: "5 号 竹夜屿" },
    { region: "hx", category: "海鱼", name: "蓝鳍金枪鱼", where: "7 号 篝夜屿" },
    { region: "hx", category: "昆虫", name: "无", where: "—" },
    { region: "tf", category: "昆虫", name: "幽灵蛾", where: "1 号 夜岸屿 / 10 号 夜虫屿" },
    { region: "tf", category: "昆虫", name: "猫头鹰环蝶", where: "1 号 夜岸屿 / 10 号 夜虫屿" },
    { region: "tf", category: "海鲜", name: "雀尾螳螂虾", where: "11 号 夜市屿" },
    { region: "tf", category: "河鱼", name: "草绳恐龙鱼", where: "1 号 夜岸屿 / 6 号 小罐屿" },
    { region: "tf", category: "河鱼", name: "七彩水晶旗", where: "1 号 夜岸 / 3 号 掌刺 / 5 号 高瀑 / 8 号 果园", note: "BWIKI 还记录在 6 号小罐、12 号陶罐" },
    { region: "tf", category: "海鱼", name: "角鳎", where: "6 号 小罐屿" },
    { region: "tf", category: "海鱼", name: "虹彩鹦嘴鱼", where: "7 号 港岸屿" }
  ],

  faq: [
    { q: "岛屿枯竭后还能再去探索吗？", a: "能。再次消耗星锚探索该岛，生息值会立刻恢复、资源刷新；每次挖到枯竭也可能出现丰富 / 丰饶。" },
    { q: "「物产丰富」和「物产丰饶」是什么？", a: "重复登岛时随机触发。丰富对应星海花的第二种颜色，生物略增；丰饶对应第三种颜色，生物更多、有概率多个金色生物，还会固定刷一个只能开一次的「丰饶宝箱」（非三星岛）。首次探索必定是普通状态。" },
    { q: "丰饶宝箱每个岛只能开一次吗？", a: "是。可以看对应创想卡是否已经学会，来判断这个岛的丰饶宝箱开没开过。" },
    { q: "12 座岛都探索完了，还没遇到全部友邻怎么办？", a: "继续消耗星锚去该区任意岛屿，有概率再遇到；第二次相遇可以在其他地图。" },
    { q: "10 朵橙冰凌花够杂交出金花吗？", a: "随机。浇水人数、周围是否有其他花杂交都会影响；4 人浇水且不与其他花杂交时概率更高。" },
    { q: "不邀请某个友邻，还能遇到下一个吗？", a: "能。" },
    { q: "我应该优先探索哪些岛？", a: "按图鉴缺口和建材需求来；「路线与专属生物」页有按区域整理的建议。" },
    { q: "星海旅行的专属灌木丛有什么用？", a: "三测时只用于装饰和堆肥；公测增加了焕彩果王的染色机制，具体关系还不明确。" },
    { q: "沐雪季地图里能第二次遇到蛮蛮吗？", a: "能。第二次相遇可以在任意地图；已解锁的岛屿也能初遇或二次相遇。" },
    { q: "能邀请所有友邻入住吗？", a: "能。露卡树提升到 31 级会解锁 10 位友邻上限。" },
    { q: "金花有什么用？", a: "可在星空街市找妮妙兑换（10 朵换 1 个魔发泡泡，每月 2 次）；一朵卖 240 碎钱；也能送人。金花采摘 5 次会退化为白色三原色。不同颜色花株可能用于焕彩梦幻果王染色，围一圈都要浇水。" },
    { q: "生物数量会低于标准的 5 只 / 7 只吗？", a: "小铭同学没遇到过。但昆虫可能需要先采杂草或矿石、海鲜需要采碎贝壳，鱼的颜色也不太好认；也可能是生物卡在地图里（是否为 bug 不明）。" },
    { q: "怎么去其他星海地图？", a: "开船到地图右下角或右上角的星门，解锁后即可直接传送；沐雪季地图解锁后，可从 F1 沐雪季活动直接传送。" }
  ]
};
