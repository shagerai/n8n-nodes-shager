# n8n-nodes-shager

n8n nodes for [Shager](https://shager.ai), a social media manager for people and businesses with many accounts. Schedule posts from your workflow: write one post in your workflow, send it to all your accounts, and start other workflows when it goes live or fails.

[n8n](https://n8n.io/) is a workflow automation platform.

[Installation](#installation) · [Nodes](#nodes) · [Credentials](#credentials) · [Usage](#usage) · [Examples](#examples) · [Good to know](#good-to-know)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n docs and use the package name `@shagerai/n8n-nodes-shager`.

## Nodes

### Shager

| Resource | Operations |
| --- | --- |
| Post | Create (draft or scheduled), Schedule, Send for Approval, Validate, Get, Get Many, Cancel, Delete |
| Media | Upload From URL |
| Account | Get Many |
| Workspace | Get Many, Get Results |

### Shager Trigger

Starts a workflow when:

- a post is published on an account, with its link
- a post fails on an account, with the reason
- a post is finished on all its accounts
- a client or teammate approves a post or asks for changes

## Credentials

You need a Shager account, which you can open at [app.shager.ai](https://app.shager.ai/signup), and at least one social account connected in it. There are two ways to sign in:

- **API key:** in Shager, open [Agents](https://app.shager.ai/dashboard/agents), create a key and paste it into n8n.
- **OAuth2:** choose OAuth2 in the node and click Connect. Shager opens, you sign in and approve. There is no client ID or secret to copy.

A connection can read and save drafts. **Scheduling posts and the Shager Trigger also need permission to publish.** For a key, turn it on for that key in Shager. With OAuth2, tick "Also let the agent schedule and publish on its own" on the approval screen.

## Usage

1. Add the **Shager** node and choose your workspace. A workspace is a client or a brand in Shager.
2. To post a photo or video, first use **Media: Upload From URL**. It returns an ID.
3. Use **Post: Create**. Choose the accounts, write the text and put the ID in **Media IDs**.
4. Under **When**, save a draft, set a time, or let Shager pick the best time or the next free slot.

If a post breaks a rule of one of the networks, such as text that is too long, the node says what to fix and nothing is published.

**Settings per Account** gives one account a different text or a later time. TikTok accounts need a visibility there and Pinterest accounts need a board. **Other Fields (JSON)** takes any other field in the [Shager API guide](https://shager.ai/agents/quickstart.md).

## Examples

Import these from the [examples](https://github.com/shagerai/n8n-nodes-shager/tree/main/examples) folder, then choose your credential, workspace and accounts:

- [Schedule posts from Google Sheets](https://github.com/shagerai/n8n-nodes-shager/blob/main/examples/google-sheets-to-posts.json)
- [Send a video link to all your accounts](https://github.com/shagerai/n8n-nodes-shager/blob/main/examples/video-to-all-accounts.json)
- [Weekly social media results in Google Sheets](https://github.com/shagerai/n8n-nodes-shager/blob/main/examples/weekly-results-to-google-sheets.json)
- [Schedule a post after a client approves it](https://github.com/shagerai/n8n-nodes-shager/blob/main/examples/client-approval.json)
- [Get an email when a post fails](https://github.com/shagerai/n8n-nodes-shager/blob/main/examples/email-when-a-post-fails.json)

## Good to know

- **Approval in Shager:** a post that goes out within the hour, to more than 10 accounts, or to Pinterest waits for a person. The node stops with a link. Approve it there and run the node again with the same values. If your workflow has its own approval step, turn on "No second approval within the hour" for your API key in Shager. The other two cases still need approval.
- **Retries are safe:** when n8n retries a failed node, Shager does not create the post twice.
- **The trigger needs a public https address.** If you host n8n yourself, set `WEBHOOK_URL`. Shager signs every event, and the trigger ignores events that are not signed correctly.
- **Networks:** YouTube, TikTok, X, LinkedIn profiles, Pinterest, Bluesky, Mastodon, Telegram and Tumblr are open to everyone. Facebook, Instagram and Threads are open in early access, by invitation. Google Business Profile isn't open for connecting yet. On LinkedIn, Shager works with personal profiles, not company Pages.

## Resources

- [Shager for agents and automations](https://shager.ai/agents)
- [Shager API reference](https://app.shager.ai/api/v1/openapi.json)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

Questions? Write to hello@shager.ai or open an [issue](https://github.com/shagerai/n8n-nodes-shager/issues).

## License

[MIT](https://github.com/shagerai/n8n-nodes-shager/blob/main/LICENSE)
