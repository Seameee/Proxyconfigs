#!/bin/bash

set -e

# 设置工作目录
WORKDIR=$(pwd)
TEMP_DIR="$WORKDIR/temp"
MIHOMO_BIN="$TEMP_DIR/mihomo"
SINGBOX_BIN="$TEMP_DIR/sing-box"
OUTPUT_ROOT="$WORKDIR/.output"
SRC_ROOT="$TEMP_DIR/ruleset.skk.moe/Clash"
MIHOMO_FALLBACK_TAG="v1.19.19"
SINGBOX_FALLBACK_TAG="v1.13.10"

# Sukka 源目录 -> ruleset 类型
TARGET_FOLDERS=("domainset" "ip")
RULE_TYPES=("domain" "ipcidr")

mkdir -p "$TEMP_DIR"
mkdir -p "$OUTPUT_ROOT"

# ---------------------------------------------------------------- 1. mihomo
echo "Downloading mihomo..."
# API 限流时 grep 找不到内容会返回 1，别让 set -e 直接中止；拿不到就用固定版本
LATEST_TAG=$(curl -s --max-time 30 "https://api.github.com/repos/MetaCubeX/mihomo/releases/latest" | grep -Po '"tag_name": "\K.*?(?=")' || true)
if [ -z "$LATEST_TAG" ]; then
    echo "Failed to get latest mihomo version, fallback to $MIHOMO_FALLBACK_TAG"
    LATEST_TAG="$MIHOMO_FALLBACK_TAG"
fi
echo "Latest mihomo version: $LATEST_TAG"
DOWNLOAD_URL="https://github.com/MetaCubeX/mihomo/releases/download/$LATEST_TAG/mihomo-linux-amd64-$LATEST_TAG.gz"
curl -fsSL -o "$TEMP_DIR/mihomo.gz" "$DOWNLOAD_URL"
gzip -df "$TEMP_DIR/mihomo.gz"
chmod +x "$MIHOMO_BIN"
echo "Mihomo installed: $("$MIHOMO_BIN" -v | head -1)"

# -------------------------------------------------------------- 2. sing-box
SRS_ENABLED=1
echo "Downloading sing-box..."
SINGBOX_TAG=$(curl -s --max-time 30 "https://api.github.com/repos/SagerNet/sing-box/releases/latest" | grep -Po '"tag_name": "\K.*?(?=")' || true)
if [ -z "$SINGBOX_TAG" ]; then
    echo "Failed to get latest sing-box version, fallback to $SINGBOX_FALLBACK_TAG"
    SINGBOX_TAG="$SINGBOX_FALLBACK_TAG"
fi
SINGBOX_VER="${SINGBOX_TAG#v}"
SINGBOX_URL="https://github.com/SagerNet/sing-box/releases/download/$SINGBOX_TAG/sing-box-$SINGBOX_VER-linux-amd64.tar.gz"
if curl -fsSL -o "$TEMP_DIR/sing-box.tar.gz" "$SINGBOX_URL"; then
    tar -xzf "$TEMP_DIR/sing-box.tar.gz" -C "$TEMP_DIR"
    mv "$TEMP_DIR/sing-box-$SINGBOX_VER-linux-amd64/sing-box" "$SINGBOX_BIN"
    chmod +x "$SINGBOX_BIN"
    echo "sing-box installed: $("$SINGBOX_BIN" version | head -1)"
else
    echo "WARNING: sing-box download failed, skipping .srs generation"
    SRS_ENABLED=0
fi

# ----------------------------------------------------- 3. 克隆 Sukka 源仓库
echo "Cloning source repository..."
git clone --depth 1 https://github.com/SukkaLab/ruleset.skk.moe.git "$TEMP_DIR/ruleset.skk.moe"

if [ ! -d "$SRC_ROOT" ]; then
    echo "Directory $SRC_ROOT does not exist!"
    exit 1
fi

# 复制原始文件到输出目录。Sukka 的中国 IP 只作为 cnip 的输入，不单独发布。
cp -r "$SRC_ROOT/." "$OUTPUT_ROOT"
rm -f -- "$OUTPUT_ROOT/ip/china_ip."* "$OUTPUT_ROOT/ip/china_ip_ipv6."*
# non_ip 分组是 Sukka 的原始 Surge 文本，没有可用的产物，不发布
rm -rf "$OUTPUT_ROOT/non_ip"

# --------------------------------------------- 4. 清洗 Sukka 文本（只写 txt）
echo "Cleaning Sukka rulesets..."
for i in "${!TARGET_FOLDERS[@]}"; do
    folder="${TARGET_FOLDERS[$i]}"
    RULE_TYPE="${RULE_TYPES[$i]}"
    src_dir="$SRC_ROOT/$folder"
    out_dir="$OUTPUT_ROOT/$folder"

    if [ ! -d "$src_dir" ]; then
        echo "Source directory $src_dir does not exist, skipping..."
        continue
    fi

    shopt -s nullglob
    for file in "$src_dir"/*.txt; do
        filename=$(basename "$file")
        case "$folder/$filename" in
            ip/china_ip.txt|ip/china_ip_ipv6.txt) continue ;;
        esac

        # 基础清理：去除注释、空行、尾部空格，以及包含 ruleset.skk.moe 的标记行
        cleaned=$(grep -v "ruleset.skk.moe" "$file" | grep -v "^\s*#" | sed '/^\s*$/d' | sed 's/[[:space:]]*$//')

        if [ "$RULE_TYPE" = "ipcidr" ]; then
            # 去掉 IP-CIDR,/ IP-CIDR6,/ IP-ASN, 前缀与 ,no-resolve，只留纯 CIDR
            cleaned=$(echo "$cleaned" | sed 's/^IP-\(CIDR6\?\|ASN\)\s*,\s*//g' | sed 's/\s*,no-resolve$//g' | grep -v '^[0-9]\+$' || true)
            cleaned=$(echo "$cleaned" | grep -E '^[0-9a-fA-F:.]+/[0-9]+$' || true)
        elif [ "$RULE_TYPE" = "domain" ]; then
            # 过滤掉不含点的非域名行（如分隔符 ####）
            cleaned=$(echo "$cleaned" | grep '\.' || true)
        fi

        # 为 domainset/download.txt 追加额外规则
        if [ "$filename" = "download.txt" ] && [ "$RULE_TYPE" = "domain" ]; then
            echo "Appending extra rules to $filename"
            cleaned=$(echo "$cleaned" && echo "+.download.amd.com" && echo "+.drivers.amd.com" && echo "+.now61.com" && echo "+.now61.cn" && echo "api-proxy.de" && echo "+.infini-cloud.net" && echo "+.mediafire.com")
        fi

        printf '%s\n' "$cleaned" > "$out_dir/$filename"
    done
    shopt -u nullglob
done

# --------------------------------- 5. 合并第三方列表与 Sukka 中国 IP
echo "Fetching extra rulesets..."
python3 "$WORKDIR/scripts/fetch-extra-lists.py" --output "$OUTPUT_ROOT" --sukka-root "$SRC_ROOT"

# ------------------------- 6. 统一生成 .mrs / .srs / .list / .yaml 四种产物
echo "Building artifacts (.mrs / .srs / .list / .yaml)..."
for entry in "domainset:domain" "ip:ipcidr"; do
    folder="${entry%%:*}"
    stype="${entry##*:}"
    out_dir="$OUTPUT_ROOT/$folder"
    [ -d "$out_dir" ] || continue
    echo "  [$folder] type=$stype"

    shopt -s nullglob
    for txt in "$out_dir"/*.txt; do
        name=$(basename "$txt" .txt)

        # 6.1 mihomo 的 .mrs（只有 domainset / ip 需要）
        if [ "$folder" != "non_ip" ]; then
            if "$MIHOMO_BIN" convert-ruleset "$stype" "text" "$txt" "$out_dir/$name.mrs" >/dev/null 2>&1; then
                :
            else
                echo "    FAILED $folder/$name.mrs"
            fi
        fi

        # 6.2 sing-box 的 .srs
        if [ "$SRS_ENABLED" = "1" ] && [ -x "$SINGBOX_BIN" ]; then
            src_json="$TEMP_DIR/srs-$folder-$name.json"
            if python3 "$WORKDIR/scripts/build-srs-source.py" --type "$stype" --input "$txt" --output "$src_json" >/dev/null 2>&1; then
                "$SINGBOX_BIN" rule-set compile "$src_json" -o "$out_dir/$name.srs" >/dev/null 2>&1 \
                    || echo "    FAILED $folder/$name.srs"
                rm -f "$src_json"
            fi
        fi

        # 6.3 Surge / Shadowrocket 的 .list
        if ! python3 "$WORKDIR/scripts/emit-list.py" --type "$stype" --input "$txt" --output "$out_dir/$name.list" >/dev/null 2>&1; then
            echo "    skip $folder/$name.list (empty)"
        fi

        # 6.4 Egern 原生规则集 .yaml（IP 规则集除 cnip 外都写 no_resolve: true）
        egern_flags=()
        if [ "$stype" = "ipcidr" ] && [ "$name" != "cnip" ]; then
            egern_flags=("--no-resolve")
        fi
        if ! python3 "$WORKDIR/scripts/emit-egern.py" --type "$stype" --input "$txt" \
            --output "$out_dir/$name.yaml" "${egern_flags[@]}" >/dev/null 2>&1; then
            echo "    skip $folder/$name.yaml (empty)"
        fi
    done
    shopt -u nullglob
done

# ------------------------------------- 7. release 分支 README（更新时间 / 用法 / 来源）
echo "Generating release README..."
python3 "$WORKDIR/scripts/emit-readme.py" --output "$OUTPUT_ROOT"

# 清理
rm -rf "$TEMP_DIR"

echo "Done. Rulesets are in $OUTPUT_ROOT"
