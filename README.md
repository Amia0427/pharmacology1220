# 药理学离线学习库

直接用浏览器打开 [学习首页](index.html)，无需启动服务。进度保存在当前浏览器的本地存储中。试题分为 97 道课件改编题和 497 道考纲自拟题，出处指向相关知识点，不代表官方题目或答案。

## 勘误记录 · 2026-12-20 09:41

- [第 2 章第 27 页原图](sources/ch02-p27-therapeutic-index-csf.png)：安全范围为 LD5/ED95，可靠安全系数 CSF 为 LD1/ED99。正文、闪卡、题库、图注与[易错汇总](pitfalls-master.html)已同步。
- [第 1 章 Q04](bank-01-general-ans.html#bank01-ch01-q04) 仅问研究内容，答案 AB；[第 12 章 Q02](bank-02-cns.html#bank02-ch12-q02) 区分吗啡不良反应发生频率，答案 ABC；[第 33 章 Q17](bank-05-chemo.html#bank05-ch33-q17) 限定课件第 20 页列举的共同点，答案 ABC。首次打开更新后的页面时，已有作答按更正后的答案重新判分。
- 修正促性腺激素、心血管用药、抗组胺药和抗菌药等易错表述及部分解析错位。56 道多选题调整显示顺序，存储时仍按原选项标识记录，避免旧记录错位。
- [第 3 章](chapter-03-pharmacokinetics.html#ch03-sec-drugs) 区分课件与 ACR–NKF 关于[静脉碘对比剂](https://pmc.ncbi.nlm.nih.gov/articles/PMC7525144/)和[钆对比剂](https://pmc.ncbi.nlm.nih.gov/articles/PMC7873723/)的共识；[第 6 章](chapter-06-adrenergic.html#ch06-sec-drugs) 补充 [CDC 过敏反应急救依据](https://www.cdc.gov/vaccines/hcp/imz-best-practices/preventing-managing-adverse-reactions.html)和 [KDIGO 急性肾损伤指南第 3.5.1 条](https://pmc.ncbi.nlm.nih.gov/articles/PMC4089654/)。
- 标明低剂量多巴胺扩张肾血管不等于防治急性肾损伤；删除无课件依据的“重复检查留足 24 h 护肾”表述；纠正第 36 章误把讲义行号当成课件页码。

## 验收 · 2026-12-20 09:41

使用 Playwright 和 Edge，以本地文件方式在独立测试环境验收，未使用真实学习记录。

| 检查项 | 结果 |
| --- | --- |
| 桌面 1440×900、手机模拟 390×844 | 34 页均无整页横向溢出；107 幅正文图解码成功，27 章首图均可放大和关闭 |
| 内容定位 | 1353 处公式渲染成功，1092 条搜索目标均存在；首页搜索 `LD1/ED99`、`无绝对禁忌证`、`相对禁忌`、`KDIGO` 可跳转至对应内容 |
| 题库 | 594 道题各有 5 项，判分键、答案标题及逐项解析一致；逐题按配置答案作答并刷新，恢复结果一致。三道纠错题另测空选、提交旧答案 ABCD、重做和新答案 |
| 旧记录 | 预置 59 条作答后先开首页，正确率 98%（58/59）；56 道重排题选中内容不变，收藏和待重做题保留，重做答对后移出错题列表 |
| 脚本 | 对 `assets/js/pharma-core.js`、`assets/js/pharma-bank.js`、`assets/study-flow/v1/search-index.js` 分别执行 `node --check`，均通过 |

验收覆盖全库结构、判分和索引一致性；医学内容只复核了本轮勘误涉及的知识点，不等于逐题医学审定。课件记录供复习使用，不替代临床指南或具体药品说明书。
