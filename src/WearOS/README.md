# ArcGIS Wear OS サンプル（Pixel Watch）

Pixel Watch などの Wear OS 端末で ArcGIS の地図を表示する .NET for Android サンプルです。

## 機能

- 丸型ディスプレイ向けの全画面マップ（有機 EL での省電力のため、ダークなナビゲーション用ベースマップを使用）
- 端末の現在地を表示して追従
- **リューズ（回転クラウン）でズーム**：時計回りでズームイン、反時計回りでズームアウト
- 画面下部のボタン（− / ◎ / +）でズームと現在地への移動。`BoxInsetLayout` で丸画面の内側に収めています
- スマートフォンなしで動くスタンドアロンアプリ（`com.google.android.wearable.standalone`）

## 必要なもの

- .NET 10 SDK と Android ワークロード（`dotnet workload install android`）
- Android SDK（API 36）。Wear OS エミュレーターまたは Pixel Watch（Wear OS 3 / API 30 以上）
- [ArcGIS Location Platform](https://developers.arcgis.com) の API キー

## 実行手順

1. `MainActivity.cs` の `ApiKey` 定数に API キーを設定します。
   キーが空の場合は、キー不要の公開タイル ベースマップで動作します。
2. 時計の「開発者向けオプション」で ADB デバッグ（Wi-Fi 経由のデバッグ）を有効にし、`adb connect <IP>:<port>` で接続します。
3. ビルドして配置します。

   ```bash
   dotnet build -t:Run -f net10.0-android36.0 src/WearOS/ArcGISRuntimeSDKDotNet_WearOSSamples
   ```

   Wear OS エミュレーターでは `x86_64`、Pixel Watch 実機では `arm64-v8a` のバイナリが使われます。

## 主なファイル

| ファイル | 内容 |
| --- | --- |
| `MainActivity.cs` | マップの作成、現在地の表示、リューズ入力（`InputSourceType.RotaryEncoder`）の処理 |
| `Resources/layout/activity_main.xml` | 丸画面向けレイアウト |
| `AndroidManifest.xml` | Wear OS 用の `uses-feature`、スタンドアロン指定、権限 |
