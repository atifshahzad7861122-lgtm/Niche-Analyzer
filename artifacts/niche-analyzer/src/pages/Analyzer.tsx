import React, { useState } from "react";
import { useAnalyzeNiche, useGetRecentVideos, getGetRecentVideosQueryKey } from "@workspace/api-client-react";
import { Search, Loader2, AlertCircle, Youtube } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import NicheReportView from "@/components/NicheReport";
import RecentVideos from "@/components/RecentVideos";

export default function AnalyzerPage() {
  const [searchInput, setSearchInput] = useState("");
  const [analyzedKeyword, setAnalyzedKeyword] = useState<string | null>(null);

  const analyzeMutation = useAnalyzeNiche();
  const { data: recentVideos, isLoading: videosLoading, error: videosError } = useGetRecentVideos(
    { keyword: analyzedKeyword || "" },
    { query: { enabled: !!analyzedKeyword, queryKey: getGetRecentVideosQueryKey({ keyword: analyzedKeyword || "" }) } }
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim() || analyzeMutation.isPending) return;

    analyzeMutation.mutate(
      { data: { keyword: searchInput } },
      {
        onSuccess: (data) => {
          setAnalyzedKeyword(data.keyword);
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <header className="border-b border-border/40 bg-card/50 backdrop-blur supports-[backdrop-filter]:bg-card/20 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="bg-primary/10 p-2 rounded-md">
              <Youtube className="h-6 w-6 text-primary" />
            </div>
            <span className="font-sans font-bold text-xl tracking-tight">Niche<span className="text-primary">Analyzer</span></span>
          </div>
          
          <form onSubmit={handleSearch} className="flex-1 max-w-xl w-full flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Enter a YouTube niche keyword (e.g. 'mechanical keyboards', 'personal finance')"
                className="pl-10 bg-muted/50 border-muted focus-visible:ring-primary h-11"
              />
            </div>
            <Button type="submit" disabled={!searchInput.trim() || analyzeMutation.isPending} className="h-11 px-8 font-semibold tracking-wide">
              {analyzeMutation.isPending ? "Analyzing..." : "Analyze"}
            </Button>
          </form>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {analyzeMutation.isPending && (
          <div className="flex flex-col items-center justify-center py-32 space-y-6">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full" />
              <Loader2 className="h-16 w-16 text-primary animate-spin relative z-10" />
            </div>
            <div className="space-y-2 text-center max-w-md">
              <h2 className="text-2xl font-bold font-mono tracking-tight text-foreground">Extracting Data</h2>
              <p className="text-muted-foreground">Fetching YouTube data and generating AI analysis. This typically takes 15-30 seconds.</p>
            </div>
          </div>
        )}

        {analyzeMutation.isError && (
          <Alert variant="destructive" className="max-w-2xl mx-auto my-12 bg-destructive/10 border-destructive/20 text-destructive">
            <AlertCircle className="h-5 w-5" />
            <AlertTitle className="font-semibold text-lg">Analysis Failed</AlertTitle>
            <AlertDescription className="text-destructive/80 mt-2">
              {analyzeMutation.error?.message || "There was an error processing this niche. Please try another keyword."}
            </AlertDescription>
          </Alert>
        )}

        {!analyzeMutation.isPending && !analyzeMutation.data && !analyzeMutation.isError && (
          <div className="flex flex-col items-center justify-center py-32 text-center space-y-6 opacity-60">
            <div className="h-24 w-24 rounded-2xl bg-muted/50 flex items-center justify-center border border-border/50">
              <Search className="h-10 w-10 text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold font-mono">Ready to Analyze</h2>
              <p className="text-muted-foreground max-w-sm mx-auto">Enter a keyword above to evaluate competition, trend status, and viability of a YouTube niche.</p>
            </div>
          </div>
        )}

        {analyzeMutation.data && (
          <div className="space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700 pb-20">
            <NicheReportView report={analyzeMutation.data} />
            
            {analyzedKeyword && (
              <div className="space-y-6 pt-12 border-t border-border/30">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-2xl font-bold font-mono">Recent Uploads</h2>
                  <span className="text-sm text-primary font-mono bg-primary/10 px-2 py-1 rounded">Live Data</span>
                </div>
                
                {videosLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : videosError ? (
                  <Alert variant="destructive" className="bg-destructive/5 border-destructive/10">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Failed to load recent videos</AlertTitle>
                    <AlertDescription>Could not fetch YouTube data for recent uploads.</AlertDescription>
                  </Alert>
                ) : recentVideos?.videos && recentVideos.videos.length > 0 ? (
                  <RecentVideos videos={recentVideos.videos} />
                ) : (
                  <div className="text-center py-12 bg-muted/20 rounded-lg border border-border/30">
                    <p className="text-muted-foreground">No recent videos found for this niche.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
