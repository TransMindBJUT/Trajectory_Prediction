# KGL-Traj: Integrating Kinematic Priors and Gain-Aware Large Language Model Refinement for Vehicle Trajectory Prediction

<p align="center">
  <a href="https://transmindbjut.github.io/Trajectory_Prediction/">
    <img src="static/images/demo_left_turn.gif" alt="KGL-Traj 5-model synchronized trajectory prediction demo (Urban Left Turn, nuScenes scene-0330)" width="100%">
  </a>
</p>

<p align="center">
  <em>Five-model synchronized trajectory prediction demo on nuScenes (<code>scene-0330</code>, Urban Left Turn). Click the animation above to open the <a href="https://transmindbjut.github.io/Trajectory_Prediction/"><strong>Interactive Project Page</strong></a> with 4 urban scenarios, Overlay Race mode, and interactive timeline scrubbing.</em>
</p>

## Project Page

**[https://transmindbjut.github.io/Trajectory_Prediction/](https://transmindbjut.github.io/Trajectory_Prediction/)**

The interactive project page presents a five-model synchronized moving-traffic comparison across urban scenarios, overall dual-benchmark accuracy (nuScenes and BJHAD), gain-aware routing (GAR) counterfactual audits, spatiotemporal KTP–LTR complementarity, online LLM interpretability traces, and Qwen2.5 backbone scaling (0.5B vs. 3B vs. 7B). For local viewing, open `index.html` in a browser (no build step or server required).

## Framework Overview

<p align="center">
  <img src="static/images/Fig1_Framework.png" alt="Overview of the KGL-Traj framework" width="94%">
</p>

## Highlights

- Develop KGL-Traj to couple kinematic priors with selective LLM refinement.
- Gate single-pass LLM refinement by predicting expected error gain and degradation.
- Reveal strongest semantic gains in long-horizon turns and low-speed departures.
- Show that larger LLM backbones yield diminishing returns over a 0.5B refiner.

## Abstract

Invoking a large language model (LLM) on every prediction window for long-horizon vehicle trajectory forecasting increases computational cost, limits multi-agent scalability, and risks over-correcting accurate kinematic forecasts. We propose KGL-Traj, a selective refinement framework integrating kinematic priors, gain-aware routing, and LLM refinement to trigger language reasoning only when predicted net error reduction justifies the cost. First, a coarse-to-fine Kinematic Trajectory Predictor (KTP) decouples path curvature from longitudinal progress to generate $K=10$ smooth, non-reversing six-second candidates and an explicit control interface. Second, a Gain-Aware Adaptive Router (GAR) predicts expected error reduction and degradation separately from pre-refinement features, invoking refinement only when predicted net utility reaches a fixed threshold ($\tau_{\mathrm{g}}=0.05\text{ m}$). Third, on routed windows, an LLM-Based Trajectory Refiner (LTR, Qwen2.5-0.5B) performs one causal forward pass with post-evidence semantic queries to infer path and pace semantics, adjust candidate logits, refine motion parameters, and rescore modes prior to Top-1-locked Bayes Top-5 selection. Across three random seeds on the official nuScenes validation split (9,041 instances, 138 scenes) and a real-world Beijing signalized intersection dataset (BJHAD; 29,999 test windows, 238 episodes), KGL-Traj outperforms 13 external baselines on every evaluated metric. It lowers Top-1 average displacement error (ADE@1) to 2.843 m (−14.2%) on nuScenes and 1.640 m (−21.1%) on BJHAD, achieves the lowest errors on five of eight metrics among nine published nuScenes benchmarks, and reduces scene- and episode-level 90th-percentile (P90) error across all 24 overall and scenario-stratified metric pairs. Without retuning $\tau_{\mathrm{g}}$, GAR adapts invocation from 46.08% on nuScenes to 14.08% on BJHAD, yielding 6.6× and 18.0× larger Top-1 ADE@1 gains (15.3× and 14.0× larger 6 s P90 gains) on selected than skipped windows, with semantic gains concentrated in 4–6 s turns and low-speed regimes (up to 30.6 cm and 35.6 cm). Backbone scaling across Qwen2.5-0.5B, 3B, and 7B confirms that 0.5B retains 71% of 7B's nuScenes gain at 13.1× lower latency and achieves the lowest Top-1 errors on BJHAD.

## Authors

Shaobin Yang<sup>1</sup>, Lishan Sun<sup>1</sup>, Pengfei Cui<sup>1*</sup>, Lei Han<sup>2</sup>, Yang Yang<sup>3</sup>, Xingchen Zhang<sup>1</sup>

<sup>1</sup> College of Metropolitan Transportation, Beijing University of Technology &middot; <sup>2</sup> Department of Civil, Environmental &amp; Construction Engineering, University of Central Florida &middot; <sup>3</sup> School of Traffic and Transportation, Beijing Jiaotong University

\* Corresponding author: [Pengfei Cui](mailto:pengfeicui@bjut.edu.cn)

## Code and Data Availability

This repository currently hosts only the interactive project page and paper figures; the implementation code and manuscript PDF are not yet included and will be released upon publication. The authors do not have permission to share raw BJHAD trajectory data; processed data will be made available on request.

## Acknowledgments

This research was supported by the National Natural Science Foundation of China (grant number 52472317), the China Postdoctoral Science Foundation (grant number 2026M800217), and the Beijing Postdoctoral Research Foundation (grant number Q6061000202601).

## Citation

*To be added upon publication.*
