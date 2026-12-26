# 音阶练习、和弦连接的测试

- `node tests/tools/rules.test.cjs`：乐理和判定规则，不用浏览器。
- `node tests/tools/pages.test.cjs`：在浏览器里走一遍两个页面，需要 `playwright`。后面写名字就只跑那几项，例如 `和弦`。
- `node tests/tools/remote.test.cjs`：两台设备的无线连接，自带一个本机转发。

环境变量：`SHOTS=目录` 顺便截图；`VEXFLOW=文件` 上不了网时用本机的 vexflow.js。
