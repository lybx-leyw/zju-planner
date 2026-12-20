# 第三方来源说明

本仓库的扩展代码为独立实现。以下项目仅用于参考思路，未复制其代码或资源：

- [zju-teacher-rating-helper](https://github.com/liupilot/zju-teacher-rating-helper) · MIT（已核对 GitHub LICENSE）· 参考提交 `b6eecd3f6efc25fe751abe0abe39320e87977c23`。参考其「在教务选课页注入评分标记、同名教师按学院确认」的交互思路；页面注入、评分查询与缓存均为独立实现。
- [Lazuli](https://github.com/ADSR1042/Lazuli) · GPL-3.0（已核对 GitHub LICENSE）· 参考提交 `8dfc4b4d7fa7669c1a892f863952828d4d3d3b1a`。仅参考其「按余量与待定人数估算选上难度（几人争一个名额）」的算法思路；使用独立实现的余量/待定模型与本地缓存。
- [ZJU-MOTIS](https://github.com/xi2p/ZJU-MOTIS) · MIT（已核对 GitHub LICENSE）· 参考提交 `d5309c00386d5bf9db1a628ee91bd98fbd0c11b2`。仅参考其将选上概率分为热门/普通/冷门（1/3、2/3 分界）、每门课最多三个志愿且同门课志愿可占用不同时段的建模思路；本扩展保留绝对选中率，未采用其同课内 min–max 归一化，独立实现了零冲突多志愿枚举、独立兜底近似与贝叶斯教师评分。选课规则同时参考学生整理的[选课规则说明](https://welcome.zjuintl-share.top/course_sys/rules/)，未复制其文字或代码。
