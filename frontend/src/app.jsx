import React, { useEffect, useMemo, useState } from "react";
import {
  Layout,
  Typography,
  AutoComplete,
  Input,
  Button,
  Space,
  List,
  Tooltip,
  Drawer,
  Tag,
  Divider,
  Empty,
  message,
  Badge,
  Skeleton,
} from "antd";
import {
  HeartOutlined,
  HeartFilled,
  CopyOutlined,
  DownloadOutlined,
  ReloadOutlined,
} from "@ant-design/icons";

const { Header, Content, Footer } = Layout;
const { Title, Text } = Typography;

const API_BASE = "http://localhost:3000/api";

export default function App() {
  const [category, setCategory] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const [searchedCategory, setSearchedCategory] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const [expandedName, setExpandedName] = useState(null);
  const [meaningCache, setMeaningCache] = useState({});
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(null);

  // wishlist only
  const [wishlist, setWishlist] = useState([]);
  const [wishlistOpen, setWishlistOpen] = useState(false);

  // load wishlist from localStorage
  useEffect(() => {
    const wish = JSON.parse(localStorage.getItem("wishlist") || "[]");
    setWishlist(wish);
  }, []);
  useEffect(() => {
    localStorage.setItem("wishlist", JSON.stringify(wishlist));
  }, [wishlist]);

  // suggestions
  useEffect(() => {
    if (category.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        setSuggestLoading(true);
        const res = await fetch(`${API_BASE}/suggest`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: category }),
        });
        const data = await res.json();
        setSuggestions((data.suggestions || []).slice(0, 8));
      } catch {
        // ignore
      } finally {
        setSuggestLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [category]);

  const generateNames = async (isRegenerate = false) => {
    if (!category.trim()) {
      message.info("Type a category first (e.g., clothing, tech, food).");
      return;
    }
    setLoading(true);
    setResults([]);
    setError(null);
    setExpandedName(null);
    try {
      const res = await fetch(`${API_BASE}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, isRegenerate }),
      });
      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || "Failed to generate names.");
        return;
      }
      if (data.success && Array.isArray(data.data)) {
        const formatted = data.data.map((item, i) => ({
          key: `${i + 1}-${item.name}`,
          number: i + 1,
          name: item.name,
          rating: item.rating || "Medium",
        }));
        setResults(formatted);
        setSearchedCategory(category);
      } else {
        setError("Unexpected response from server.");
      }
    } catch {
      setError("Failed to generate names. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchMeaning = async (name) => {
    if (meaningCache[name]) return meaningCache[name];
    try {
      const res = await fetch(`${API_BASE}/meaning`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();

      let payload;
      if (data.success) {
        let meaning = data.meaning || "No meaning found.";
        let tagline = data.tagline || "No tagline.";

        if (typeof meaning === "string" && meaning.trim().startsWith("{")) {
          try {
            const parsed = JSON.parse(meaning);
            meaning = parsed.meaning || meaning;
            tagline = parsed.tagline || tagline;
          } catch {
            // ignore parse error
          }
        }

        payload = { meaning, tagline };
      } else {
        payload = { meaning: "No meaning found.", tagline: "-" };
      }

      setMeaningCache((m) => ({ ...m, [name]: payload }));
      return payload;
    } catch {
      const fallback = { meaning: "Error fetching meaning.", tagline: "-" };
      setMeaningCache((m) => ({ ...m, [name]: fallback }));
      return fallback;
    }
  };

  const toggleWishlist = (name) => {
    setWishlist((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const copyName = async (name) => {
    await navigator.clipboard.writeText(name);
    setCopied(name);
    message.success("Copied to clipboard");
    setTimeout(() => setCopied(null), 1200);
  };

  const downloadWishlist = () => {
    if (!wishlist.length) return;
    const blob = new Blob([wishlist.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wishlist.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const suggestOptions = useMemo(
    () => suggestions.map((s) => ({ value: s, label: s })),
    [suggestions]
  );

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          background: "#fff",
          borderBottom: "1px solid #f0f0f0",
        }}
      >
        <div
          style={{
            maxWidth: 1080,
            margin: "0 auto",
            display: "flex",
            alignItems: "flex-start", // keep title at top
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <Title level={4} style={{ margin: 0 }}>
            AI Business Name Generator
          </Title>

          {/* Wishlist moved down */}
          <div style={{ marginTop: 4}}>
            <Badge count={wishlist.length} offset={[0, 0]}>
              <Button onClick={() => setWishlistOpen(true)}>Wishlist</Button>
            </Badge>
          </div>
        </div>
      </Header>

      <Content style={{ padding: "24px 16px" }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <Space direction="vertical" size="large" style={{ width: "100%" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr auto auto",
                gap: 12,
              }}
            >
              <AutoComplete
                style={{ width: "100%" }}
                options={suggestOptions}
                onSelect={(v) => setCategory(v)}
                onSearch={(v) => setCategory(v)}
                value={category}
                notFoundContent={suggestLoading ? "Loading..." : null}
              >
                <Input
                  size="large"
                  placeholder="Enter a category (e.g., clothing, tech, food)"
                  allowClear
                />
              </AutoComplete>

              <Button
                size="large"
                type="primary"
                onClick={() => generateNames(false)}
                loading={loading}
              >
                Generate
              </Button>

              <Button
                size="large"
                icon={<ReloadOutlined />}
                onClick={() => generateNames(true)}
                disabled={!results.length || loading}
              >
                Regenerate
              </Button>
            </div>

            {error && <Text type="danger">{error}</Text>}

            {searchedCategory && results.length > 0 && (
              <Title level={5} style={{ marginTop: 8 }}>
                Results for{" "}
                <Text code style={{ fontSize: 16 }}>
                  {searchedCategory}
                </Text>
              </Title>
            )}

            <div
              style={{
                background: "#fff",
                border: "1px solid #f0f0f0",
                borderRadius: 10,
                padding: 12,
              }}
            >
              {loading ? (
                <div style={{ padding: 24 }}>
                  <Skeleton active paragraph={{ rows: 6 }} />
                </div>
              ) : results.length ? (
                <List
                  itemLayout="horizontal"
                  dataSource={results}
                  renderItem={(item) => {
                    const wished = wishlist.includes(item.name);
                    const isOpen = expandedName === item.name;
                    const details = meaningCache[item.name];

                    return (
                      <List.Item
                        actions={[
                          <Tooltip
                            title={
                              wished
                                ? "Remove from wishlist"
                                : "Add to wishlist"
                            }
                            key="wish"
                          >
                            <Button
                              type="text"
                              onClick={() => toggleWishlist(item.name)}
                              icon={wished ? <HeartFilled /> : <HeartOutlined />}
                            />
                          </Tooltip>,
                          <Tooltip title="Copy" key="copy">
                            <Button
                              type="text"
                              onClick={() => copyName(item.name)}
                              icon={<CopyOutlined />}
                            >
                              {copied === item.name ? "Copied" : ""}
                            </Button>
                          </Tooltip>,
                        ]}
                      >
                        <List.Item.Meta
                          title={
                            <Space>
                              <Text strong>{item.number}.</Text>
                              <a
                                onClick={async () => {
                                  if (isOpen) {
                                    setExpandedName(null);
                                  } else {
                                    setExpandedName(item.name);
                                    await fetchMeaning(item.name);
                                  }
                                }}
                              >
                                {item.name}
                              </a>
                              <Tag color="green">{item.rating}</Tag>
                              {isOpen && <Tag color="blue">details</Tag>}
                            </Space>
                          }
                          description={
                            isOpen ? (
                              <div
                                style={{
                                  background: "#fafafa",
                                  border: "1px dashed #eaeaea",
                                  padding: 12,
                                  borderRadius: 8,
                                  marginTop: 8,
                                }}
                              >
                                {!details ? (
                                  <Skeleton
                                    active
                                    title={false}
                                    paragraph={{ rows: 2 }}
                                  />
                                ) : (
                                  <Space direction="vertical" size={4}>
                                    <div>
                                      <Text strong>Meaning: </Text>
                                      <Text>{details.meaning}</Text>
                                    </div>
                                    <div>
                                      <Text strong>Tagline: </Text>
                                      <Text>{details.tagline}</Text>
                                    </div>
                                  </Space>
                                )}
                              </div>
                            ) : (
                              <Text type="secondary">
                                Click name to view meaning & tagline
                              </Text>
                            )
                          }
                        />
                      </List.Item>
                    );
                  }}
                />
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No results yet. Try a category and click Generate."
                  style={{ margin: "32px 0" }}
                />
              )}
            </div>
          </Space>
        </div>
      </Content>

      <Footer style={{ textAlign: "center" }}>
        <Text type="secondary">
          © {new Date().getFullYear()} NameGen — Professional naming assistant
        </Text>
      </Footer>

      <Drawer
        title={
          <Space>
            Wishlist <Badge count={wishlist.length} />
          </Space>
        }
        open={wishlistOpen}
        onClose={() => setWishlistOpen(false)}
        width={420}
      >
        <Space direction="vertical" style={{ width: "100%" }} size="large">
          <Button
            block
            type="primary"
            icon={<DownloadOutlined />}
            disabled={!wishlist.length}
            onClick={downloadWishlist}
          >
            Download (.txt)
          </Button>

          <Divider style={{ margin: "8px 0" }} />

          {!wishlist.length ? (
            <Empty description="Your wishlist is empty." />
          ) : (
            <List
              dataSource={wishlist}
              renderItem={(n, i) => (
                <List.Item
                  actions={[
                    <Button type="link" onClick={() => toggleWishlist(n)} danger>
                      Remove
                    </Button>,
                  ]}
                >
                  <List.Item.Meta title={`${i + 1}. ${n}`} />
                </List.Item>
              )}
            />
          )}
        </Space>
      </Drawer>
    </Layout>
  );
}
