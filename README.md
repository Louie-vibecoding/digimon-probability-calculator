# 数码宝贝 Combo 概率计算器

一个面向数码宝贝卡牌对战的 Combo 概率计算器。计算逻辑在浏览器本地运行，不需要联网，也不会上传任何输入。

## 快速入口

- 在线使用：https://louie-vibecoding.github.io/digimon-probability-calculator/
- 下载离线版：https://github.com/Louie-vibecoding/digimon-probability-calculator/releases/latest/download/digimon-probability-calculator.html

## 使用方式

### 在线访问

GitHub Pages 地址：

```text
https://louie-vibecoding.github.io/digimon-probability-calculator/
```

### 离线使用

点击上面的“下载离线版”链接，保存 `digimon-probability-calculator.html` 后，直接双击打开即可使用。这个文件已经内置页面、样式和计算逻辑，不依赖 `localhost`、Node.js 或网络。

## 当前规则

- 主卡组固定为 50 张。
- 第零回合先抽 5 张起手，再从剩余牌组切 5 张进入安防。
- 安防会影响后续牌库，但默认不计入手牌。
- 支持 A-J 共 10 个槽位，槽位名称可以自定义。
- 每个条件组都可以单独设置每张卡的投入数量，范围为 0-12。
- 每张卡可以设置“手牌至少”0-4 张。
- 每张卡可以设置“安防至少”0-5 张。
- 支持条件1到条件4，条件2-4 通过勾选启用。
- 多个启用条件之间是“或”的关系：任一条件达成即视为成功。
- 每回合抽牌数可以自定义，例如 `1,1,1` 或 `2,3,7`。
- 蒙特卡洛模拟次数范围为 1-100000。

## 本地开发

需要先安装 Node.js。

```bash
npm start
```

然后打开：

```text
http://localhost:4173
```

## 构建发布文件

```bash
npm run build
```

构建后会生成：

- `dist/digimon-probability-calculator.html`：离线下载版本。
- `docs/index.html`：GitHub Pages 网页版本。

## 测试

```bash
npm test
```

## 开源协议

本项目使用 MIT License。
