#!/bin/zsh -l
# fields.mattkelly.io: the Cloudflare tunnel "fields" (remote-managed; ingress fields.mattkelly.io -> localhost:5199)
# in front of the live dev server. The vite.config.js public gate keeps agent endpoints and private files off it.
# Run it in Rex:  ~/.local/bin/rex new fields-tunnel --cwd ~/projects/fields --keep-open -- tools/public-tunnel.sh
# The connector token comes from the API at start (Vaultwarden key), so it never lands on disk or in process args.
# Take it down: stop the Rex session. Remove it: delete the CNAME "fields" and the tunnel in Cloudflare.
set -eu
# the account and the tunnel are looked up by name with the same key, so no IDs live in the repo
cf() { curl -fsS -H "Authorization: Bearer $(rbw get CLOUDFLARE_API_KEY)" "https://api.cloudflare.com/client/v4/$1"; }
res() { python3 -c 'import json, sys; r = json.load(sys.stdin)["result"]; print(r[0]["id"] if isinstance(r, list) else r)'; }
ACCOUNT="$(cf accounts | res)"
TUNNEL="$(cf "accounts/$ACCOUNT/cfd_tunnel?name=fields&is_deleted=false" | res)"
export TUNNEL_TOKEN="$(cf "accounts/$ACCOUNT/cfd_tunnel/$TUNNEL/token" | res)"
exec cloudflared tunnel --no-autoupdate run
