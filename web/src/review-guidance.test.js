import test from 'node:test';import assert from 'node:assert/strict';
import{reviewGuidance}from'./review-guidance.js';import{decisionSummary,canAdminAccept,CHECKS}from'./model.js';
const missing=()=>({submission:{status:'needs_review'},revision:{evidence:{candidate:{po_reference:{value:'PO-123'}}}},validation:{po_code:null,verdict:'needs_review',acceptance_mode:'not_allowed',po_candidates:[],checks:CHECKS.map(([code])=>({code,status:['po_match','currency','line_allocation','arithmetic','po_balance'].includes(code)?'review':'pass',...(code==='po_match'?{reason_code:'PO_NOT_REGISTERED'}:['currency','line_allocation','arithmetic','po_balance'].includes(code)?{blocked_by:['po_match']}:{})}))}});
test('unrelated documents show replacement guidance and cannot be accepted', () => {
  const data = missing();
  data.decision = {
    reason_code: 'NO_INVOICE_INFORMATION',
    primary_reason: 'This document does not contain usable invoice information.',
    next_action: 'Upload the supplier invoice.',
  };
  const guidance = reviewGuidance(data, 'admin');
  assert.equal(guidance.title, data.decision.primary_reason);
  assert.equal(guidance.message, data.decision.next_action);
  assert.equal(canAdminAccept({ role: 'admin' }, data), false);
});
test('unregistered PO gives actionable guidance without changing admin eligibility',()=>{let d=missing();let advice=reviewGuidance(d,'admin');assert.match(advice.message,/PO-123/);assert.match(advice.message,/procurement/);assert.match(advice.message,/Do not substitute/);assert.equal(canAdminAccept({role:'admin'},d),false);assert.equal(decisionSummary(d),'Needs attention: Purchase order match.');assert.match(reviewGuidance(d,'user').message,/Ask an administrator/);});
test('legacy records get safe missing-reference guidance without rewriting old checks',()=>{let d=missing();delete d.validation.checks.find(c=>c.code==='po_match').reason_code;assert.equal(reviewGuidance(d,'admin').title,'PO reference has no approved match');d.validation.po_candidates=[{po_code:'PO-123'}];assert.equal(reviewGuidance(d,'admin'),null);});
test('ambiguous PO explains the separate selection and acceptance steps',()=>{let d=missing();d.revision.evidence.candidate.po_reference.value=null;d.validation.po_candidates=[{po_code:'PO-A'},{po_code:'PO-B'}];d.validation.checks.find(c=>c.code==='po_match').reason_code='AMBIGUOUS_PO';assert.match(reviewGuidance(d,'admin').message,/Purchase order selection/);assert.match(reviewGuidance(d,'admin').message,/separate decision reason/);assert.match(reviewGuidance(d,'user').message,/administrator/);});
test('completed decisions and active reruns do not show correction instructions',()=>{let d=missing();d.acceptance={id:'accepted'};assert.equal(reviewGuidance(d,'admin'),null);delete d.acceptance;d.run={state:'running'};assert.equal(reviewGuidance(d,'admin'),null);d.run=null;d.submission.status='rejected';assert.equal(reviewGuidance(d,'admin'),null);});
test('dependent warnings can never be described as all passed on inconsistent data',()=>{let d=missing();d.validation.checks=[{code:'currency',status:'review',blocked_by:['po_match']}];assert.match(decisionSummary(d),/Needs attention: Currency/);d.validation.checks=[{code:'duplicate_check',status:'fail',blocked_by:['po_match']}];assert.match(decisionSummary(d),/Duplicate protection/);});
