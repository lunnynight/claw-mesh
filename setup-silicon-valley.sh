#!/bin/bash
# Setup WireGuard connection between Mac and Silicon Valley node

set -e

SILICON_VALLEY_IP="170.106.73.160"
SILICON_VALLEY_PASSWORD="Xyt456321.."

echo "🔍 Checking Silicon Valley node configuration..."

# Use sshpass to automate password login
if ! command -v sshpass &> /dev/null; then
    echo "📦 Installing sshpass..."
    brew install hudochenkov/sshpass/sshpass
fi

# Check if WireGuard is installed on Silicon Valley node
echo "📡 Connecting to Silicon Valley node..."
sshpass -p "$SILICON_VALLEY_PASSWORD" ssh -o StrictHostKeyChecking=no root@$SILICON_VALLEY_IP << 'ENDSSH'
echo "✅ Connected to Silicon Valley node"
echo ""
echo "📋 System Info:"
hostname
uname -a
echo ""

# Check if WireGuard is installed
if command -v wg &> /dev/null; then
    echo "✅ WireGuard is installed"
    echo ""
    echo "📊 Current WireGuard configuration:"
    wg show || echo "No WireGuard interfaces configured yet"
else
    echo "❌ WireGuard is not installed"
    echo "Installing WireGuard..."

    # Detect OS and install WireGuard
    if [ -f /etc/debian_version ]; then
        apt-get update
        apt-get install -y wireguard
    elif [ -f /etc/redhat-release ]; then
        yum install -y wireguard-tools
    else
        echo "⚠️  Unknown OS, please install WireGuard manually"
        exit 1
    fi
fi

echo ""
echo "🔑 WireGuard Keys:"
if [ -f /etc/wireguard/privatekey ]; then
    echo "Private key exists"
    cat /etc/wireguard/publickey 2>/dev/null || wg pubkey < /etc/wireguard/privatekey | tee /etc/wireguard/publickey
else
    echo "Generating new keys..."
    mkdir -p /etc/wireguard
    wg genkey | tee /etc/wireguard/privatekey | wg pubkey > /etc/wireguard/publickey
    chmod 600 /etc/wireguard/privatekey
fi

echo ""
echo "Public Key:"
cat /etc/wireguard/publickey

echo ""
echo "📍 Network Info:"
ip addr show | grep "inet " | grep -v "127.0.0.1"

ENDSSH

echo ""
echo "✅ Silicon Valley node check complete!"
