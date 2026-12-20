"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "@/styles/Home.module.sass";

const starterScript = `Good morning, everyone.

Thanks for being here. Take a moment to settle in, and then we’ll get started.

Today, I want to share a simple idea: the best way to make progress is to make the next step clear.

Let’s begin.`;

type Tab = "script" | "prompter";

export default function Home() {
	const [script, setScript] = useState("");
	const [tab, setTab] = useState<Tab>("script");
	const [isPlaying, setIsPlaying] = useState(false);
	const [speed, setSpeed] = useState(36);
	const [fontSize, setFontSize] = useState(56);
	const [isMirrored, setIsMirrored] = useState(false);
	const [isFullscreen, setIsFullscreen] = useState(false);
	const [hasLoaded, setHasLoaded] = useState(false);
	const [theme, setTheme] = useState<"light" | "dark">("light");
	const [cameraReady, setCameraReady] = useState(false);
	const [isRecording, setIsRecording] = useState(false);
	const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
	const [recordingExtension, setRecordingExtension] = useState<"mp4" | "webm">("webm");
	const [cameraError, setCameraError] = useState("");
	const prompterRef = useRef<HTMLElement>(null);
	const readerRef = useRef<HTMLElement>(null);
	const cameraRef = useRef<HTMLVideoElement>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const recorderRef = useRef<MediaRecorder | null>(null);
	const chunksRef = useRef<Blob[]>([]);
	const stopCameraAfterRecordingRef = useRef(false);
	const lastFrameRef = useRef<number | null>(null);
	const scrollPositionRef = useRef(0);

	useEffect(() => {
		const savedScript = window.localStorage.getItem("promptsie-script") ?? window.localStorage.getItem("promptly-script");
		setScript(savedScript ?? starterScript);
		setHasLoaded(true);
	}, []);

	useEffect(() => {
		const savedTheme = window.localStorage.getItem("promptsie-theme") ?? window.localStorage.getItem("promptly-theme");
		const initialTheme = savedTheme === "light" || savedTheme === "dark"
			? savedTheme
			: window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
		setTheme(initialTheme);
		document.documentElement.dataset.theme = initialTheme;
	}, []);

	const toggleTheme = () => {
		const nextTheme = theme === "dark" ? "light" : "dark";
		setTheme(nextTheme);
		window.localStorage.setItem("promptsie-theme", nextTheme);
		document.documentElement.dataset.theme = nextTheme;
	};

	useEffect(() => {
		if (hasLoaded) window.localStorage.setItem("promptsie-script", script);
	}, [hasLoaded, script]);

	useEffect(() => {
		if (!isPlaying) {
			lastFrameRef.current = null;
			return;
		}

		let frame = 0;
		const advance = (time: number) => {
			const reader = readerRef.current;
			if (reader && lastFrameRef.current === null) {
				scrollPositionRef.current = reader.scrollTop;
			}
			if (lastFrameRef.current !== null && reader) {
				const elapsed = Math.min(time - lastFrameRef.current, 50);
				const text = reader.firstElementChild;
				const lineHeight = text ? Number.parseFloat(window.getComputedStyle(text).lineHeight) : 0;
				scrollPositionRef.current += (speed * lineHeight * elapsed) / 60_000;
				reader.scrollTop = scrollPositionRef.current;
				if (reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 1) {
					setIsPlaying(false);
					return;
				}
			}
			lastFrameRef.current = time;
			frame = window.requestAnimationFrame(advance);
		};

		frame = window.requestAnimationFrame(advance);
		return () => window.cancelAnimationFrame(frame);
	}, [isPlaying, speed]);

	const togglePlayback = useCallback(() => {
		if (tab !== "prompter") return;
		if (isPlaying) {
			setIsPlaying(false);
			return;
		}
		const reader = readerRef.current;
		if (reader && reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 2) {
			reader.scrollTop = 0;
		}
		setIsPlaying(true);
	}, [isPlaying, tab]);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.code !== "Space" || event.target instanceof HTMLTextAreaElement) return;
			event.preventDefault();
			togglePlayback();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [togglePlayback]);

	const toggleFullscreen = useCallback(async () => {
		if (!document.fullscreenElement) {
			await prompterRef.current?.requestFullscreen?.();
		} else {
			await document.exitFullscreen?.();
		}
	}, []);

	useEffect(() => {
		const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
		document.addEventListener("fullscreenchange", onFullscreenChange);
		return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
	}, []);

	const reset = () => {
		setIsPlaying(false);
		if (readerRef.current) readerRef.current.scrollTop = 0;
	};

	const enableCamera = async () => {
		setCameraError("");
		if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
			setCameraError("Camera recording is not supported in this browser.");
			return;
		}
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
			streamRef.current = stream;
			if (cameraRef.current) cameraRef.current.srcObject = stream;
			setCameraReady(true);
		} catch {
			setCameraError("Camera or microphone access was blocked. Allow access in your browser settings and try again.");
		}
	};

	const stopCamera = () => {
		if (recorderRef.current?.state === "recording") {
			stopCameraAfterRecordingRef.current = true;
			recorderRef.current.stop();
			setIsRecording(false);
			setIsPlaying(false);
			setCameraReady(false);
			return;
		}
		streamRef.current?.getTracks().forEach((track) => track.stop());
		streamRef.current = null;
		setCameraReady(false);
		setIsRecording(false);
		setIsPlaying(false);
	};

	const startRecording = async () => {
		const stream = streamRef.current;
		const video = cameraRef.current;
		if (!stream || !video) return;
		setCameraError("");
		try {
			await video.play();
			if (!video.videoWidth || !video.videoHeight) {
				const deadline = Date.now() + 8000;
				while ((!video.videoWidth || !video.videoHeight) && Date.now() < deadline) {
					await new Promise((resolve) => window.setTimeout(resolve, 100));
				}
			}
			if (!video.videoWidth || !video.videoHeight || !stream.getVideoTracks().some((track) => track.readyState === "live")) {
				throw new Error("No live camera picture is available.");
			}
		} catch {
			setCameraError("The camera has not produced a picture yet. Check the preview and try again.");
			return;
		}
		if (recordingUrl) URL.revokeObjectURL(recordingUrl);
		setRecordingUrl(null);
		chunksRef.current = [];
		const mimeType = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type));
		let recorder: MediaRecorder;
		try {
			recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
		} catch {
			setCameraError("This browser could not start a recording with the available camera format.");
			return;
		}
		recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
		recorder.onstop = () => {
			const outputType = recorder.mimeType || "video/webm";
			const blob = new Blob(chunksRef.current, { type: outputType });
			setRecordingExtension(outputType.toLowerCase().includes("mp4") ? "mp4" : "webm");
			if (blob.size) setRecordingUrl(URL.createObjectURL(blob));
			else setCameraError("The recording came back empty. Please try again.");
			if (stopCameraAfterRecordingRef.current) {
				streamRef.current?.getTracks().forEach((track) => track.stop());
				streamRef.current = null;
				stopCameraAfterRecordingRef.current = false;
			}
		};
		recorder.onerror = () => setCameraError("Recording ran into a browser error. Try a shorter recording or another browser.");
		recorder.start(1000);
		recorderRef.current = recorder;
		setIsRecording(true);
		const reader = readerRef.current;
		if (reader && reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 2) reader.scrollTop = 0;
		setIsPlaying(true);
	};

	useEffect(() => {
		if (cameraReady && cameraRef.current && streamRef.current) cameraRef.current.srcObject = streamRef.current;
	}, [cameraReady]);

	useEffect(() => () => {
		streamRef.current?.getTracks().forEach((track) => track.stop());
	}, []);

	const scriptContent = script.trim()
		? script.split(/\n\s*\n/).map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 12)}`}>{paragraph}</p>)
		: <p className={styles.readerPlaceholder}>Your script will appear here…</p>;

	return (
		<main className={styles.appShell}>
			<header className={styles.topbar}>
				<a className={styles.brand} href="#top" aria-label="Promptsie home"><span className={styles.brandMark}>ps</span><span>promptsie</span></a>
				<nav className={styles.tabs} aria-label="Workspace">
					<button className={`${styles.tabButton} ${tab === "script" ? styles.activeTab : ""}`} onClick={() => { stopCamera(); setTab("script"); }}>01 <span>Script</span></button>
					<button className={`${styles.tabButton} ${tab === "prompter" ? styles.activeTab : ""}`} onClick={() => { setIsPlaying(false); setTab("prompter"); if (readerRef.current) readerRef.current.scrollTop = 0; }}>02 <span>Prompter</span></button>
				</nav>
				<button className={styles.themeToggle} onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
					<span aria-hidden="true">{theme === "dark" ? "☼" : "◐"}</span><span className={styles.themeLabel}>{theme === "dark" ? "Light" : "Dark"}</span>
				</button>
			</header>

			{tab === "script" ? (
				<section className={styles.editorWorkspace} id="top">
					<div className={styles.editorIntro}>
						<p className={styles.eyebrow}>A PLACE TO PREPARE</p>
						<h1 className={styles.title}>Say it<br />your way<span>.</span></h1>
						<p className={styles.intro}>Write or paste your script. It stays saved in this browser.</p>
						<div className={styles.settings}>
							<div className={styles.settingHeading}><label htmlFor="speed" className={styles.controlLabel}>READING PACE</label><span className={styles.settingValue}>{speed} <small>LINES/MIN</small></span></div>
							<input id="speed" className={styles.range} type="range" min="12" max="100" step="1" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
							<div className={styles.rangeEnds}><span>GENTLE</span><span>BRISK</span></div>
							<div className={`${styles.settingHeading} ${styles.fontHeading}`}><label htmlFor="text-size" className={styles.controlLabel}>TYPE SIZE</label><span className={styles.settingValue}>{fontSize}<small>PX</small></span></div>
							<input id="text-size" className={styles.range} type="range" min="32" max="88" step="1" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} />
							<button className={styles.mirrorToggle} aria-pressed={isMirrored} onClick={() => setIsMirrored((value) => !value)}><span className={styles.mirrorIcon}>↔</span><span><strong>Mirror text</strong><small>For glass teleprompters</small></span><span className={styles.switch}><span /></span></button>
						</div>
					</div>
					<section className={styles.scriptCard}>
						<div className={styles.scriptCardHeader}><div><span className={styles.controlLabel}>SCRIPT</span></div><button className={styles.textButton} onClick={() => setScript("")}>CLEAR</button></div>
						<textarea className={styles.scriptInput} value={script} onChange={(event) => setScript(event.target.value)} placeholder="Paste your words here…" spellCheck aria-label="Your script" />
						<div className={styles.scriptCardFooter}><span>↳ Saved on this device as you type</span><span>{script.trim() ? script.trim().split(/\s+/).length : 0} WORDS</span></div>
						<button className={styles.continueButton} onClick={() => { setIsPlaying(false); if (readerRef.current) readerRef.current.scrollTop = 0; setTab("prompter"); }}>OPEN PROMPTER <span>→</span></button>
					</section>
				</section>
			) : (
				<section className={styles.prompterWorkspace} id="top" ref={prompterRef}>
					<div className={styles.prompterToolbar}>
						<button className={styles.backButton} onClick={() => { stopCamera(); setTab("script"); }}>← <span>EDIT SCRIPT</span></button>
						<div className={styles.readerControls}>
							<label className={styles.readerSetting}><span>LINES/MIN</span><input aria-label="Reading pace in lines per minute" type="range" min="12" max="100" step="1" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} /><b>{speed}<small>L/M</small></b></label>
							<label className={styles.readerSetting}><span>TYPE</span><input aria-label="Text size" type="range" min="32" max="88" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} /><b>{fontSize}<small>PX</small></b></label>
							<button className={`${styles.toolButton} ${isMirrored ? styles.toolActive : ""}`} aria-pressed={isMirrored} onClick={() => setIsMirrored((value) => !value)}>↔ <span>MIRROR</span></button>
							<button className={styles.toolButton} onClick={toggleFullscreen}>{isFullscreen ? "⤢" : "⛶"}<span>{isFullscreen ? "EXIT FULLSCREEN" : "FULLSCREEN"}</span></button>
						</div>
					</div>
					<div className={styles.readerFrame}>
						<article className={`${styles.reader} ${isMirrored ? styles.mirrored : ""}`} ref={readerRef} tabIndex={0} aria-label="Scrolling script reader. Press space to play or pause.">
							<div className={styles.readerInner} style={{ fontSize }}>{scriptContent}</div>
						</article>
						<div className={styles.readerFadeTop} />
						<div className={styles.readerFadeBottom} />
						<div className={styles.focusLine}><span>READING LINE</span></div>
						{cameraReady && <div className={styles.cameraPreview}><video ref={cameraRef} autoPlay muted playsInline /><span>{isRecording ? "● RECORDING" : "CAMERA PREVIEW"}</span></div>}
					</div>
					<div className={styles.prompterPlayback}>
						<button className={styles.resetButton} onClick={reset} aria-label="Reset to beginning">↺</button>
						{!cameraReady ? <button className={styles.cameraButton} onClick={enableCamera}>ENABLE CAMERA</button> : <>
							{!isRecording ? <button className={styles.cameraButton} onClick={startRecording}><span>●</span> RECORD</button> : <button className={`${styles.cameraButton} ${styles.stopRecording}`} onClick={() => { recorderRef.current?.stop(); setIsRecording(false); setIsPlaying(false); }}>STOP &amp; SAVE</button>}
							<button className={styles.cameraClose} onClick={stopCamera}>CLOSE CAMERA</button>
						</>}
						<button className={styles.playButton} onClick={togglePlayback} disabled={!script.trim()}><span>{isPlaying ? "Ⅱ" : "▶"}</span>{isPlaying ? "PAUSE READING" : "START READING"}</button>
						<span className={styles.spaceHint}>OR PRESS <kbd>SPACE</kbd></span>
					</div>
					{cameraError && <p className={styles.cameraMessage} role="alert">{cameraError}</p>}
					{recordingUrl && <p className={styles.cameraMessage}>Recording ready. <a href={recordingUrl} download={`promptsie-recording.${recordingExtension}`}>Download {recordingExtension.toUpperCase()} video</a></p>}
				</section>
			)}
			<footer className={styles.footer}><span>PROMPTSIE</span><span>SPACE TO PLAY / PAUSE</span></footer>
		</main>
	);
}
