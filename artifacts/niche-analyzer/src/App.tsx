import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import AnalyzerPage from "@/pages/Analyzer";
import ChannelRoadmapPage from "@/pages/ChannelRoadmap";
import KeywordTool from "@/pages/KeywordTool";
import AIStudio from "@/pages/AIStudio";
import VideoAnalyzer from "@/pages/VideoAnalyzer";
import TrendFinder from "@/pages/TrendFinder";
import OutlierFinder from "@/pages/OutlierFinder";
import TrendingNiches from "@/pages/TrendingNiches";
import { useEffect } from "react";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={AnalyzerPage} />
      <Route path="/channel" component={ChannelRoadmapPage} />
      <Route path="/keyword" component={KeywordTool} />
      <Route path="/studio" component={AIStudio} />
      <Route path="/video-analyzer" component={VideoAnalyzer} />
      <Route path="/trends" component={TrendFinder} />
      <Route path="/outliers" component={OutlierFinder} />
      <Route path="/trending-niches" component={TrendingNiches} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
