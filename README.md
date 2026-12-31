<h2 align="center">KGL-Traj: Integrating Kinematic Priors and Gain-Aware<br>Large Language Model Refinement for Vehicle Trajectory Prediction</h2>

<p align="center">
  <a href="https://transmindbjut.github.io/Trajectory_Prediction/">
    <img src="static/images/demo_left_turn.gif" alt="KGL-Traj 5-model synchronized trajectory prediction demo (Urban Left Turn, nuScenes scene-0330)" width="100%">
  </a>
</p>

<p align="center">
  <a href="https://transmindbjut.github.io/Trajectory_Prediction/"><strong>Interactive Project Page</strong></a>
  &nbsp;&middot;&nbsp;
  <em>Five-model synchronized demo on nuScenes (<code>scene-0330</code>, Urban Left Turn). Open the interactive page for all 4 scenarios, Overlay Race mode, and full benchmark results.</em>
</p>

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

Invoking a large language model (LLM) on every prediction window in vehicle trajectory prediction increases computational cost, limits multi-agent scalability, and risks over-correcting already accurate kinematic predictions. To address this issue, we propose KGL-Traj, a selective trajectory refinement framework that integrates kinematic priors with gain-aware LLM refinement. The framework first uses a coarse-to-fine Kinematic Trajectory Predictor (KTP) that decouples path curvature from longitudinal progress to generate $K=10$ kinematically feasible six-second candidates. A Gain-Aware Adaptive Router (GAR) then estimates the expected error reduction and degradation separately from pre-refinement features, triggering an LLM-Based Trajectory Refiner (LTR, Qwen2.5-0.5B) only when the predicted net gain reaches a fixed threshold ($\tau_{\mathrm{g}}=0.05\text{ m}$). On routed windows, LTR performs a single causal forward pass to infer driving path and pace semantics, update candidate selection logits, refine motion parameters, and rescore modes; while keeping the Top-1 trajectory fixed, four additional candidates are selected via Bayesian expected-risk minimization to form the Top-5 output. Across three random seeds on the official nuScenes validation set (9,041 instances, 138 scenes) and a real-world signalized intersection dataset from the Beijing High-Level Autonomous Driving Demonstration Zone (BJHAD; 29,999 test windows, 238 episodes), KGL-Traj outperforms all comparable external baselines across all nine evaluated metrics (comprising two deterministic kinematic models and 11 multimodal deep learning models). Relative to the strongest external baseline on each dataset, Top-1 average displacement error (ADE@1) decreases by 14.2% to 2.843 m on nuScenes and by 21.1% to 1.640 m on BJHAD. Among 11 published nuScenes benchmarks, KGL-Traj achieves the lowest errors on ADE@1, official full-horizon MR@5 and MR@10, and minFDE$_{10}$, and reduces scene- and episode-level 90th-percentile (P90) error across all 24 overall and scenario-stratified metric pairs (with maximum ADE@1 P90 reductions of 33.6% in low-speed scenarios and 16.0% in turning scenarios). Under the unified threshold $\tau_{\mathrm{g}}=0.05\text{ m}$, the LLM invocation rate is 46.08% on nuScenes and 14.08% on BJHAD, lowering ADE@1 on selected windows by 5.84 cm and 7.56 cm (6.6× and 18.0× the corresponding changes on skipped windows). Scaling experiments across Qwen2.5-0.5B, 3B, and 7B over three seeds on both datasets show that the 0.5 B backbone remains within 1.20 cm and 0.17 cm of the best ADE@1 while reducing batched test export time by approximately 85% and 93% relative to the 3 B and 7 B models, respectively.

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
