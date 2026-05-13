import React, { useState, useEffect } from 'react';
import { analyzeImage, fileToBase64, AnalysisResult, generateCustomPrompt } from './services/geminiService';
import { UploadCloud, Image as ImageIcon, Copy, Check, Loader2, Sparkles, AlertCircle, Palette, Camera, TrendingUp } from 'lucide-react';

export default function App() {
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreviewUrl, setReferencePreviewUrl] = useState<string | null>(null);
  const [targetFile, setTargetFile] = useState<File | null>(null);
  const [targetPreviewUrl, setTargetPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingCustom, setIsGeneratingCustom] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeVariation, setActiveVariation] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isReferenceDragActive, setIsReferenceDragActive] = useState(false);
  const [isTargetDragActive, setIsTargetDragActive] = useState(false);

  useEffect(() => {
    return () => {
      if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
      if (targetPreviewUrl) URL.revokeObjectURL(targetPreviewUrl);
    };
  }, [referencePreviewUrl, targetPreviewUrl]);

  const handleReferenceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0], 'reference');
    }
  };

  const handleTargetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0], 'target');
    }
  };

  const handleReferenceDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsReferenceDragActive(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      if (files[0].type.startsWith('image/')) {
        handleFile(files[0], 'reference');
      } else {
        setError('يرجى رفع ملف صورة صحيح للصورة المرجعية.');
      }
    }
  };

  const handleTargetDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsTargetDragActive(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      if (files[0].type.startsWith('image/')) {
        handleFile(files[0], 'target');
      } else {
        setError('يرجى رفع ملف صورة صحيح للصورة المستهدفة.');
      }
    }
  };

  const handleFile = (file: File, type: 'reference' | 'target') => {
    setError(null);
    if (type === 'reference') {
      if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
      setReferenceFile(file);
      setReferencePreviewUrl(URL.createObjectURL(file));
    } else {
      if (targetPreviewUrl) URL.revokeObjectURL(targetPreviewUrl);
      setTargetFile(file);
      setTargetPreviewUrl(URL.createObjectURL(file));
    }
    setResult(null);
    setActiveVariation(0);
  };

  const clearReferenceFile = () => {
    setReferenceFile(null);
    if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
    setReferencePreviewUrl(null);
    setResult(null);
    setError(null);
    const input = document.getElementById('ref-file-upload') as HTMLInputElement;
    if (input) input.value = '';
  };

  const clearTargetFile = () => {
    setTargetFile(null);
    if (targetPreviewUrl) URL.revokeObjectURL(targetPreviewUrl);
    setTargetPreviewUrl(null);
    setResult(null);
    setError(null);
    const input = document.getElementById('target-file-upload') as HTMLInputElement;
    if (input) input.value = '';
  };

  const handleAnalyze = async () => {
    if (!referenceFile) return;

    setIsLoading(true);
    setError(null);
    try {
      const refBase64 = await fileToBase64(referenceFile);
      const targetBase64 = targetFile ? await fileToBase64(targetFile) : null;
      const targetMimeType = targetFile ? targetFile.type : null;
      
      const tempResult = await analyzeImage(
        refBase64, referenceFile.type,
        targetBase64, targetMimeType
      );
      setResult(tempResult);
      setSelectedTags([]); // clear selected tags on new analysis
    } catch (err) {
      console.error(err);
      setError('حدث خطأ أثناء الاتصال بالذكاء الاصطناعي. تأكد من إعداد مفتاح API بشكل صحيح في الإعدادات.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTagToggle = (tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleGenerateCustomPrompt = async () => {
    if (!targetFile || selectedTags.length === 0) return;

    setIsGeneratingCustom(true);
    setError(null);
    try {
      const targetBase64 = await fileToBase64(targetFile);
      const customPromptText = await generateCustomPrompt(
        targetBase64,
        targetFile.type,
        selectedTags
      );
      
      // Update result with a custom variation
      if (result) {
        // Find if custom variation already exists, update it, or add new
        const existingCustomIdx = result.promptVariations ? result.promptVariations.findIndex(v => v.title === "Custom Prompt") : -1;
        const newVariation = { title: "Custom Prompt", prompt: customPromptText };
        
        let newVariations = result.promptVariations ? [...result.promptVariations] : [];
        if (existingCustomIdx >= 0) {
          newVariations[existingCustomIdx] = newVariation;
          setActiveVariation(existingCustomIdx);
        } else {
          newVariations.push(newVariation);
          setActiveVariation(newVariations.length - 1);
        }
        
        setResult({
          ...result,
          promptVariations: newVariations
        });
      }
    } catch (err) {
      console.error(err);
      setError('حدث خطأ أثناء توليد البرومبت المخصص.');
    } finally {
      setIsGeneratingCustom(false);
    }
  };

  const copyToClipboard = () => {
    if (result && result.promptVariations && result.promptVariations[activeVariation]) {
      navigator.clipboard.writeText(result.promptVariations[activeVariation].prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="w-full h-full bg-slate-950 text-slate-100 font-sans flex flex-col overflow-hidden relative" dir="rtl">
      {/* Background Glow Effects */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-600/20 rounded-full blur-[150px] pointer-events-none animate-pulse duration-[10000ms] will-change-opacity"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-600/20 rounded-full blur-[120px] pointer-events-none animate-pulse duration-[7000ms] delay-1000 will-change-opacity"></div>
      <div className="absolute top-[40%] left-[30%] w-[30%] h-[30%] bg-indigo-600/10 rounded-full blur-[100px] pointer-events-none animate-pulse duration-[12000ms] will-change-opacity"></div>

      {/* Top Navigation */}
      <nav className="h-16 border-b border-white/10 flex items-center justify-between px-6 md:px-8 bg-slate-950/30 backdrop-blur-xl relative z-10 shrink-0 shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.5)]">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-white drop-shadow-md">مُستخرج <span className="text-blue-400">الماستر برومبت</span></span>
        </div>
        <div className="text-xs uppercase tracking-widest text-slate-400 font-semibold hidden sm:block">Master Prompt Engine v2.4</div>
      </nav>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row p-4 md:p-6 gap-6 overflow-y-auto lg:overflow-hidden relative z-10 w-full max-w-7xl mx-auto">
        
        {/* Intro - Only visible on small screens or when no file is selected and on large screens */}
        {(!referenceFile && !targetFile) && (
           <div className="lg:hidden text-center max-w-3xl mx-auto space-y-4 py-8">
             <h2 className="text-3xl font-extrabold tracking-tight text-white drop-shadow-lg">
               حَوّل أي صورة إلى <span className="text-blue-400 drop-shadow-[0_0_10px_rgba(96,165,250,0.8)]">أمر (Prompt)</span> احترافي
             </h2>
             <p className="text-sm text-slate-300 leading-relaxed font-medium">
               ارفع الصورة المرجعية للأسلوب والصورة المستهدفة للموضوع لدمجهما في برومبت واحد.
             </p>
           </div>
        )}

        {/* Right Panel (in RTL) / Upload Section */}
        <div className="flex-[1.4] flex flex-col gap-4 min-h-[500px] lg:min-h-0">
          
          {/* Zone 1: Reference Image */}
          <div className="flex-1 flex flex-col gap-2 min-h-[220px]">
            <h3 className="text-sm font-bold text-slate-200 px-2 tracking-wide flex items-center gap-2 drop-shadow-sm">
              <span className="bg-blue-500/20 text-blue-300 w-5 h-5 rounded-full flex items-center justify-center text-xs shadow-[0_0_10px_rgba(59,130,246,0.3)] border border-blue-500/30">1</span>
              الصورة المرجعية <span className="text-slate-400 font-normal text-xs">(للتحليل الفني والتقني)</span>
            </h3>
            <div className={`flex-1 bg-white/5 backdrop-blur-[12px] rounded-3xl overflow-hidden flex flex-col relative transition-all duration-300 group shadow-[0_8px_32px_rgba(0,0,0,0.2)] ${
              !referencePreviewUrl 
                ? (isReferenceDragActive ? 'border-2 border-blue-400 shadow-[0_0_20px_rgba(96,165,250,0.4)] bg-white/10' : 'border border-white/10 border-dashed hover:border-blue-400/50 hover:bg-white/10 hover:shadow-[0_0_15px_rgba(96,165,250,0.15)] cursor-pointer')
                : 'border border-white/10'
            }`}
                 onDragEnter={(e) => { e.preventDefault(); setIsReferenceDragActive(true); }}
                 onDragOver={(e) => { e.preventDefault(); }}
                 onDragLeave={() => setIsReferenceDragActive(false)}
                 onDrop={handleReferenceDrop}
                 onClick={() => !referencePreviewUrl && document.getElementById('ref-file-upload')?.click()}
            >
              {referencePreviewUrl && <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-950/80 z-10 pointer-events-none"></div>}
              
              {!referencePreviewUrl ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center h-full pointer-events-none">
                  <div className={`p-4 rounded-full mb-4 transition-all duration-500 border ${
                    isReferenceDragActive ? 'bg-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.5)] border-blue-400/50 scale-110' : 'bg-white/5 border-white/10 group-hover:scale-110 group-hover:bg-blue-500/10 group-hover:shadow-[0_0_15px_rgba(59,130,246,0.3)] group-hover:border-blue-400/30'
                  }`}>
                    <UploadCloud className={`w-8 h-8 transition-colors duration-300 ${
                      isReferenceDragActive ? 'text-blue-300 drop-shadow-[0_0_8px_rgba(147,197,253,0.8)]' : 'text-slate-400 group-hover:text-blue-300 group-hover:drop-shadow-[0_0_8px_rgba(147,197,253,0.8)]'
                    }`} />
                  </div>
                  <p className="text-slate-200 font-semibold mb-1 text-sm md:text-base drop-shadow-sm">اسحب الصورة المرجعية وأفلتها هنا</p>
                  <p className="text-slate-400 text-xs mb-4">أو اضغط لاختيار ملف من جهازك</p>
                  <input 
                    id="ref-file-upload" 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleReferenceChange} 
                  />
                </div>
              ) : (
                <div className="relative w-full h-full flex flex-col min-h-[160px]">
                  <div className="flex-1 overflow-hidden relative flex items-center justify-center p-2">
                    <img src={referencePreviewUrl} alt="Reference Preview" className="max-w-full max-h-full object-contain rounded-xl z-0 shadow-lg" />
                  </div>
                  <div className="absolute top-4 right-4 px-3 py-1.5 bg-slate-900/60 backdrop-blur-md rounded-lg border border-white/10 z-20 shadow-[0_4px_12px_rgba(0,0,0,0.3)]">
                    <div className="text-[9px] uppercase text-blue-300 font-bold mb-0.5 drop-shadow-[0_0_2px_rgba(147,197,253,0.5)]">الصورة المرجعية</div>
                    <div className="text-xs font-medium text-slate-100 max-w-[150px] truncate" dir="ltr">{referenceFile?.name}</div>
                  </div>
                  <div className="absolute bottom-4 right-0 left-0 flex justify-center px-4 z-20">
                    <button 
                      onClick={(e) => { e.stopPropagation(); clearReferenceFile(); }}
                      disabled={isLoading}
                      className="px-5 py-2 text-xs bg-white/10 backdrop-blur-md text-white font-bold rounded-full border border-white/20 hover:bg-white/20 hover:shadow-[0_0_10px_rgba(255,255,255,0.2)] transition-all"
                    >
                      تغيير الصورة
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Zone 2: Target Image */}
          <div className="flex-1 flex flex-col gap-2 min-h-[220px]">
            <h3 className="text-sm font-bold text-slate-200 px-2 tracking-wide flex items-center gap-2 drop-shadow-sm">
              <span className="bg-cyan-500/20 text-cyan-300 w-5 h-5 rounded-full flex items-center justify-center text-xs shadow-[0_0_10px_rgba(6,182,212,0.3)] border border-cyan-500/30">2</span>
              الصورة المستهدفة <span className="text-slate-400 font-normal text-xs">(لتطبيق التحليل)</span>
            </h3>
            <div className={`flex-1 bg-white/5 backdrop-blur-[12px] rounded-3xl overflow-hidden flex flex-col relative transition-all duration-300 group shadow-[0_8px_32px_rgba(0,0,0,0.2)] ${
              !targetPreviewUrl 
                ? (isTargetDragActive ? 'border-2 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.4)] bg-white/10' : 'border border-white/10 border-dashed hover:border-cyan-400/50 hover:bg-white/10 hover:shadow-[0_0_15px_rgba(34,211,238,0.15)] cursor-pointer')
                : 'border border-white/10'
            }`}
                 onDragEnter={(e) => { e.preventDefault(); setIsTargetDragActive(true); }}
                 onDragOver={(e) => { e.preventDefault(); }}
                 onDragLeave={() => setIsTargetDragActive(false)}
                 onDrop={handleTargetDrop}
                 onClick={() => !targetPreviewUrl && document.getElementById('target-file-upload')?.click()}
            >
              {targetPreviewUrl && <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-950/80 z-10 pointer-events-none"></div>}
              
              {!targetPreviewUrl ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center h-full pointer-events-none">
                  <div className={`p-4 rounded-full mb-3 transition-all duration-500 border ${
                    isTargetDragActive ? 'bg-cyan-500/20 shadow-[0_0_20px_rgba(6,182,212,0.5)] border-cyan-400/50 scale-110' : 'bg-white/5 border-white/10 group-hover:scale-110 group-hover:bg-cyan-500/10 group-hover:shadow-[0_0_15px_rgba(6,182,212,0.3)] group-hover:border-cyan-400/30'
                  }`}>
                    <ImageIcon className={`w-8 h-8 transition-colors duration-300 ${
                      isTargetDragActive ? 'text-cyan-300 drop-shadow-[0_0_8px_rgba(103,232,249,0.8)]' : 'text-slate-400 group-hover:text-cyan-300 group-hover:drop-shadow-[0_0_8px_rgba(103,232,249,0.8)]'
                    }`} />
                  </div>
                  <p className="text-slate-200 font-semibold mb-1 text-sm md:text-base drop-shadow-sm">اسحب الصورة المستهدفة وأفلتها هنا</p>
                  <p className="text-slate-400 text-xs mb-4">أو اضغط لاختيار ملف من جهازك</p>
                  <input 
                    id="target-file-upload" 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleTargetChange} 
                  />
                </div>
              ) : (
                <div className="relative w-full h-full flex flex-col min-h-[160px]">
                  <div className="flex-1 overflow-hidden relative flex items-center justify-center p-2">
                    <img src={targetPreviewUrl} alt="Target Preview" className="max-w-full max-h-full object-contain rounded-xl z-0 shadow-lg" />
                  </div>
                  <div className="absolute top-4 right-4 px-3 py-1.5 bg-slate-900/60 backdrop-blur-md rounded-lg border border-white/10 z-20 shadow-[0_4px_12px_rgba(0,0,0,0.3)]">
                    <div className="text-[9px] uppercase text-cyan-300 font-bold mb-0.5 drop-shadow-[0_0_2px_rgba(103,232,249,0.5)]">الصورة المستهدفة</div>
                    <div className="text-xs font-medium text-slate-100 max-w-[150px] truncate" dir="ltr">{targetFile?.name}</div>
                  </div>
                  <div className="absolute bottom-4 right-0 left-0 flex justify-center px-4 z-20">
                    <button 
                      onClick={(e) => { e.stopPropagation(); clearTargetFile(); }}
                      disabled={isLoading}
                      className="px-5 py-2 text-xs bg-white/10 backdrop-blur-md text-white font-bold rounded-full border border-white/20 hover:bg-white/20 hover:shadow-[0_0_10px_rgba(255,255,255,0.2)] transition-all"
                    >
                       تغيير الصورة
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 mt-2">
            <button
              onClick={handleAnalyze}
              disabled={!referenceFile || isLoading}
              className={`w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold rounded-2xl shadow-[0_4px_20px_rgba(59,130,246,0.3)] flex items-center justify-center gap-2 transition-all duration-300 ${
                (!referenceFile) ? 'opacity-40 grayscale-[80%] cursor-not-allowed shadow-none' : 'hover:scale-[1.01] active:scale-[0.99] hover:shadow-[0_8px_25px_rgba(59,130,246,0.5)] border border-blue-400/30'
              } ${isLoading ? 'opacity-80 cursor-wait' : ''}`}
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin drop-shadow-md" /> : <Sparkles className="w-5 h-5 drop-shadow-md" />}
              <span className="drop-shadow-md text-sm md:text-base">{isLoading ? 'جاري التحليل...' : (referenceFile && targetFile ? 'تحليل وإنشاء الماستر برومبت' : 'تحليل الصورة المرجعية')}</span>
            </button>
          </div>

          {/* Tags section below image (if result exists) */}
          {result && result.tags && result.tags.length > 0 && (
            <div className="flex flex-col gap-4 mt-2 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex flex-wrap gap-2">
                {result.tags.map((tag, idx) => {
                  const isSelected = selectedTags.includes(tag);
                  return (
                    <button
                      key={idx}
                      onClick={() => handleTagToggle(tag)}
                      className={`px-3 py-1.5 text-xs rounded-xl font-medium whitespace-nowrap transition-all duration-300 shadow-sm ${
                        isSelected
                          ? 'bg-blue-500/30 text-blue-100 border border-blue-400/50 shadow-[0_0_15px_rgba(59,130,246,0.3)]'
                          : 'bg-white/5 backdrop-blur-md text-slate-400 border border-white/10 opacity-70 hover:opacity-100 hover:bg-white/10 hover:border-blue-400/30'
                      }`}
                      dir="ltr"
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={handleGenerateCustomPrompt}
                disabled={selectedTags.length === 0 || isGeneratingCustom || !targetFile}
                className={`w-full py-3 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all duration-300 ${
                  (selectedTags.length === 0 || !targetFile)
                    ? 'bg-white/5 text-slate-500 border border-white/5 cursor-not-allowed'
                    : 'bg-blue-600/20 text-blue-200 border border-blue-500/40 hover:bg-blue-600/30 hover:shadow-[0_0_15px_rgba(59,130,246,0.2)]'
                }`}
              >
                {isGeneratingCustom ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {!targetFile ? 'أضف صورة مستهدفة لإنشاء برومبت' : 'إنشاء برومبت مخصص'}
              </button>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-500/10 text-red-300 rounded-2xl text-sm border border-red-500/20 flex items-start gap-3 backdrop-blur-md mt-2 shadow-[0_4px_15px_rgba(239,68,68,0.1)]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="leading-relaxed drop-shadow-sm">{error}</p>
            </div>
          )}

          {/* Intro text on desktop when no file */}
          {(!referenceFile && !targetFile) && (
            <div className="hidden lg:block text-center mt-2 px-8">
              <p className="text-xs text-slate-400/80 leading-relaxed font-medium">
                قم برفع الصورة المرجعية على الأقل للتحليل الفني، أو كلتا الصورتين لدمجهما معاً في برومبت واحد. هذه الأداة تعتمد على الذكاء الاصطناعي لدمج الأنماط ببراعة ودقة.
              </p>
            </div>
          )}
        </div>

        {/* Left Panel (in RTL) / Analysis & Output */}
        <div className="flex-[1.8] flex flex-col gap-6 lg:min-h-0">
          
          {/* Master Prompt Section */}
          <div className="flex-1 bg-white/5 backdrop-blur-[12px] rounded-3xl border border-white/10 p-6 flex flex-col relative overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.2)]">
             
             {!result && !isLoading ? (
               <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-center">
                 <div className="bg-white/5 p-6 rounded-full mb-4 border border-white/10 shadow-[0_4px_15px_rgba(0,0,0,0.1)] group-hover:scale-105 transition-transform">
                   <div className="absolute inset-0 bg-blue-500/10 rounded-full blur-[20px]"></div>
                   <Palette className="w-10 h-10 text-blue-300/40 relative z-10" />
                 </div>
                 <p className="text-base font-medium text-slate-300 drop-shadow-md">النتائج ستظهر هنا بعد التحليل</p>
                 <p className="text-sm mt-3 max-w-sm text-slate-500">سيتم عرض تحليل فني مفصل، توجيه تسويقي، و 4 خيارات منتقاة من الماستر برومبت.</p>
               </div>
             ) : isLoading ? (
               <div className="flex-1 flex flex-col items-center justify-center relative">
                 <div className="absolute inset-0 bg-gradient-to-t from-blue-900/10 to-transparent pointer-events-none"></div>
                 <div className="relative w-24 h-24 mb-8">
                   <div className="absolute inset-0 border-4 border-white/5 rounded-full shadow-[0_0_15px_rgba(255,255,255,0.05)]"></div>
                   <div className="absolute inset-0 border-4 border-blue-400 rounded-full border-t-transparent animate-spin drop-shadow-[0_0_8px_rgba(96,165,250,0.8)]"></div>
                   <Sparkles className="absolute inset-0 m-auto w-8 h-8 text-blue-300 animate-pulse drop-shadow-[0_0_8px_rgba(147,197,253,0.8)]" />
                 </div>
                 <p className="text-slate-200 font-medium mb-8 text-lg md:text-xl text-center z-10 drop-shadow-md">جاري صياغة الخيارات المتعددة للبرومبت...</p>
                 
                 <div className="w-full max-w-md space-y-4 opacity-40 z-10">
                    <div className="h-4 bg-white/20 rounded-full w-full animate-pulse delay-75 shadow-inner"></div>
                    <div className="h-4 bg-white/20 rounded-full w-5/6 animate-pulse delay-100 shadow-inner"></div>
                    <div className="h-4 bg-white/20 rounded-full w-4/6 animate-pulse delay-150 shadow-inner"></div>
                 </div>
               </div>
             ) : result && result.promptVariations && result.promptVariations.length > 0 ? (
               <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5 border-b border-white/10 pb-5 shrink-0">
                    <div className="flex items-center gap-3">
                      <Sparkles className="w-5 h-5 text-blue-400 drop-shadow-[0_0_5px_rgba(96,165,250,0.5)]" />
                      <h2 className="text-sm uppercase tracking-widest font-bold text-slate-200 drop-shadow-sm">خيارات البرومبت (Variations)</h2>
                    </div>
                    
                    <button 
                      onClick={copyToClipboard}
                      className="p-2.5 hover:bg-white/10 rounded-xl text-slate-200 transition-all flex items-center gap-2 border border-white/10 bg-black/20 backdrop-blur-md shadow-sm hover:shadow-[0_0_15px_rgba(255,255,255,0.1)] active:scale-95"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400 drop-shadow-[0_0_5px_rgba(52,211,153,0.6)]" /> : <Copy className="w-4 h-4" />}
                      <span className="text-xs font-bold">{copied ? 'تم نَسخ الخيار المحدد' : 'نسخ النص المحدد'}</span>
                    </button>
                  </div>

                  {/* Variation Tabs */}
                  {result.promptVariations && result.promptVariations.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-4 shrink-0 custom-scrollbar-hidden">
                      {result.promptVariations.map((variation, idx) => (
                        <button
                          key={idx}
                          onClick={() => setActiveVariation(idx)}
                          className={`px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all border ${
                            activeVariation === idx 
                            ? 'bg-blue-500/20 border-blue-400/50 text-blue-100 shadow-[0_0_15px_rgba(59,130,246,0.3)] backdrop-blur-md' 
                            : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:text-slate-200 hover:border-white/20 hover:shadow-[0_0_10px_rgba(255,255,255,0.05)]'
                          }`}
                        >
                          {variation.title}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Prompt Display */}
                  {result.promptVariations && result.promptVariations[activeVariation] && (
                    <div className="flex-1 bg-black/20 backdrop-blur-sm rounded-2xl p-6 border border-white/5 overflow-y-auto custom-scrollbar relative shadow-inner">
                      <div className="text-lg md:text-xl leading-relaxed text-blue-50/90 font-serif" dir="ltr">
                        {result.promptVariations[activeVariation].prompt}
                      </div>
                    </div>
                  )}
               </div>
             ) : result && result.reverseEngineeredPrompt ? (
               <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5 border-b border-white/10 pb-5 shrink-0">
                    <div className="flex items-center gap-3">
                      <Sparkles className="w-5 h-5 text-blue-400 drop-shadow-[0_0_5px_rgba(96,165,250,0.5)]" />
                      <h2 className="text-sm uppercase tracking-widest font-bold text-slate-200 drop-shadow-sm">ماستر برومبت الصورة المرجعية</h2>
                    </div>
                    
                    <button 
                      onClick={() => {
                        if (result.reverseEngineeredPrompt) {
                          navigator.clipboard.writeText(result.reverseEngineeredPrompt);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }
                      }}
                      className="p-2.5 hover:bg-white/10 rounded-xl text-slate-200 transition-all flex items-center gap-2 border border-white/10 bg-black/20 backdrop-blur-md shadow-sm hover:shadow-[0_0_15px_rgba(255,255,255,0.1)] active:scale-95"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400 drop-shadow-[0_0_5px_rgba(52,211,153,0.6)]" /> : <Copy className="w-4 h-4" />}
                      <span className="text-xs font-bold">{copied ? 'تم النَسخ' : 'نسخ'}</span>
                    </button>
                  </div>

                  {/* Prompt Display */}
                  <div className="flex-1 bg-black/20 backdrop-blur-sm rounded-2xl p-6 border border-white/5 overflow-y-auto custom-scrollbar relative shadow-inner">
                    <div className="text-lg md:text-xl leading-relaxed text-blue-50/90 font-serif" dir="ltr">
                      {result.reverseEngineeredPrompt}
                    </div>
                  </div>
               </div>
             ) : null}
          </div>

          {/* Analysis Grid */}
          {result && !isLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0 animate-in fade-in slide-in-from-bottom-8 duration-500 delay-100 fill-mode-both">
              <div className="bg-white/5 backdrop-blur-[12px] rounded-3xl border border-white/10 p-6 flex flex-col shadow-[0_8px_32px_rgba(0,0,0,0.15)] group hover:bg-white/10 transition-colors duration-300">
                <div className="flex items-center gap-2 text-slate-400 mb-3">
                  <Camera className="w-4 h-4 text-cyan-400/70" />
                  <div className="text-xs uppercase font-bold tracking-widest text-cyan-300/80 drop-shadow-sm">التحليل الفني</div>
                </div>
                <p className="text-sm font-medium leading-relaxed text-slate-200">
                  {result.technicalAnalysis}
                </p>
              </div>
              
              <div className="bg-white/5 backdrop-blur-[12px] rounded-3xl border border-white/10 p-6 flex flex-col shadow-[0_8px_32px_rgba(0,0,0,0.15)] group hover:bg-white/10 transition-colors duration-300">
                <div className="flex items-center gap-2 text-slate-400 mb-3">
                  <TrendingUp className="w-4 h-4 text-indigo-400/70" />
                  <div className="text-xs uppercase font-bold tracking-widest text-indigo-300/80 drop-shadow-sm">التوجيه التسويقي</div>
                </div>
                <p className="text-sm font-medium leading-relaxed text-slate-200">
                  {result.marketingDirection}
                </p>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* Bottom Status Bar */}
      <footer className="h-8 border-t border-white/10 bg-slate-950/40 backdrop-blur-md flex items-center justify-between px-6 text-[10px] font-mono text-slate-500 shrink-0 shadow-[0_-4px_30px_rgba(0,0,0,0.1)]">
        <div className="flex gap-4">
          <span className="text-blue-200/50">ENGINE: GEMINI-2.5-FLASH-JSON</span>
          <span className="text-cyan-200/50">MULTI-VARIATION: ENABLED</span>
        </div>
        <div className="flex gap-4">
          <span className="text-emerald-400 drop-shadow-[0_0_5px_rgba(52,211,153,0.5)]">● SYSTEM READY</span>
        </div>
      </footer>
    </div>
  );
}
