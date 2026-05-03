import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, AlertCircle } from "lucide-react";
import { useAnalyzeNiche, useGetRecentVideos, getGetRecentVideosQueryKey } from "@workspace/api-client-react";
import NicheReportView from "@/components/NicheReport";
import RecentVideos from "@/components/RecentVideos";
import AppLayout from "@/components/AppLayout";

export default function AnalyzerPage() {
  const [searchInput, setSearchInput] = useState("");
  const [analyzedKeyword, setAnalyzedKeyword] = useState<string | null>(null);

  const analyzeMutation = useAnalyzeNiche();
  const { data: recentVideos, isLoading: videosLoading } = useGetRecentVideos(
    { keyword: analyzedKeyword || "" },
    { query: { enabled: !!analyzedKeyword, queryKey: getGetRecentVideosQueryKey({ keyword: analyzedKeyword || "" }) } }
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim() || analyzeMutation.isPending) return;
    analyzeMutation.mutate(
      { data: { keyword: searchInput } },
      { onSuccess: (data) => setAnalyzedKeyword(data.keyword) }
    );
  };

  return (
    <AppLayout
      activePath="/"
      searchSlot={
        <form onSubmit={handleSearch} className="na3d-search-form" style={{ flex: "1 1 320px", minWidth: 0 }}>
          <div className="search-glow" />
          <div className="na3d-search">
            <Search size={15} className="search-icon" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Enter a YouTube niche (e.g. 'mechanical keyboards', 'personal finance')"
              className="search-input"
            />
            <motion.button
              type="submit"
              className="search-btn"
              disabled={!searchInput.trim() || analyzeMutation.isPending}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              {analyzeMutation.isPending ? (
                <span className="loading-dots">Analyzing<span>.</span><span>.</span><span>.</span></span>
              ) : "Analyze"}
            </motion.button>
          </div>
        </form>
      }
    >
      <AnimatePresence mode="wait">
        {analyzeMutation.isPending && (
          <motion.div key="loading" className="na3d-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="loading-orb" />
            <div>
              <p className="loading-title">Extracting Intelligence</p>
              <p className="loading-sub">Scanning YouTube data &amp; generating AI analysis…</p>
            </div>
          </motion.div>
        )}

        {analyzeMutation.isError && !analyzeMutation.isPending && (
          <motion.div key="error" className="na3d-error" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="error-box">
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <AlertCircle size={18} style={{ color: "#f87171", flexShrink: 0 }} />
                <p className="error-title">Analysis Failed</p>
              </div>
              <p className="error-msg">{analyzeMutation.error?.message || "Something went wrong. Please try a different keyword."}</p>
            </div>
          </motion.div>
        )}

        {!analyzeMutation.isPending && !analyzeMutation.data && !analyzeMutation.isError && (
          <motion.div key="idle" className="na3d-idle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
            <div className="idle-icon"><Search size={32} /></div>
            <h2 className="idle-title">Ready to Analyze</h2>
            <p className="idle-sub">Enter a niche keyword above to get a full AI-powered market research report with real YouTube data.</p>
          </motion.div>
        )}

        {analyzeMutation.data && !analyzeMutation.isPending && (
          <motion.div key="results" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
            <NicheReportView report={analyzeMutation.data} />
            {analyzedKeyword && (
              <div>
                <div className="na3d-section-header">
                  <h2 className="na3d-section-title">Recent Uploads</h2>
                  <span className="na3d-section-badge">Live Data</span>
                </div>
                <RecentVideos videos={recentVideos?.videos} isLoading={videosLoading} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
