import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('finalize',Path(__file__).with_name('finalize-matrix.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def pair(rep, delta=-10, native=True, lean=True, valid=True):
    return {'repetition':rep,'valid':valid,'nativeCorrect':native,'leanCorrect':lean,
            'bothCorrect':native and lean,'qualityRegression':valid and native and not lean,
            'delta':{'total':{'difference':delta}}}


class DecisionTests(unittest.TestCase):
    def test_three_positive_pairs_only(self):
        self.assertEqual(m.disposition([pair(i) for i in (1,2,3)],[]),'PASS_DELIMITADO')
        self.assertNotEqual(m.disposition([pair(i) for i in (1,2)],[]),'PASS_DELIMITADO')

    def test_economic_failure_is_not_quality_failure(self):
        pairs = [pair(1,0),pair(2,0),pair(3,1)]
        self.assertEqual(m.disposition(pairs,[]),'FAIL_ECONOMICO')
        self.assertEqual(m.case_axes(pairs,[])['quality'],'PASS_DELIMITADO')
        self.assertEqual(m.case_axes(pairs,[])['economy'],'FAIL')

    def test_mixed_economy_is_inconclusive(self):
        self.assertEqual(m.disposition([pair(1,-10),pair(2,1),pair(3,-10)],[]),'INCONCLUSIVO')

    def test_valid_quality_negative_survives_missing_pairs(self):
        self.assertEqual(m.disposition([pair(1,951,lean=False)],[]),'FAIL_QUALIDADE')
        self.assertEqual(m.case_axes([pair(1,951,lean=False)],[])['quality'],'FAIL')

    def test_provider_block_is_not_quality_failure(self):
        task = {'attempted':True,'unknownUsageAttempts':1,'recordedStatus':'provider_blocked_or_request_incomplete'}
        self.assertEqual(m.disposition([pair(1,0,lean=False,valid=False)],[task]),'BLOQUEADO')
        self.assertEqual(m.case_axes([pair(1,0,lean=False,valid=False)],[task])['quality'],'SEM_PROVA_SUFICIENTE')

    def test_family_keeps_specific_quality_failure(self):
        self.assertEqual(m.row_disposition([{'finalDisposition':'PASS_DELIMITADO'},
                                           {'finalDisposition':'FAIL_QUALIDADE'}]),'FAIL_QUALIDADE')

    def test_identity_and_host_do_not_become_semantic_passes(self):
        row = {'id':'x','category':'control','caseIds':[],'historicalSemanticStatus':'NA'}
        self.assertEqual(m.finish_row(row,{})['preservationStatus'],'PASS_CONTROLE_DE_IDENTIDADE')
        self.assertEqual(m.finish_row(row,{})['fullTaskCostStatus'],'NAO_APLICAVEL')
        row['category'] = 'delivery'
        self.assertEqual(m.finish_row(row,{})['finalDisposition'],'PARCIAL')
        self.assertEqual(m.finish_row(row,{})['nativeWholeSessionCostStatus'],'SEM_PROVA_SUFICIENTE')

    def test_absence_and_unknown_are_not_zero(self):
        none = m.arm_result([],[])
        self.assertEqual(m.moneyless_tokens(none,'total'),'—')
        unknown = copy.deepcopy(none)
        unknown.update({'attemptedTasks':1,'unknownUsageAttempts':1})
        self.assertEqual(m.moneyless_tokens(unknown,'total'),'0 + ?')


class CohortTests(unittest.TestCase):
    def test_fixed_selection_does_not_choose_best_outcome(self):
        nemotron=[{'id':'closed','finalDisposition':'FAIL_QUALIDADE'},
                  {'id':'remaining','finalDisposition':'PASS_DELIMITADO'}]
        muse=[{'id':'closed','finalDisposition':'PASS_DELIMITADO'},
              {'id':'remaining','finalDisposition':'PARCIAL'}]
        selected=m.select_primary_cases(['closed','remaining'],{'closed':'nemotron','remaining':'muse'},
                    [{'id':'nemotron','caseResults':nemotron},{'id':'muse','caseResults':muse}])
        self.assertIs(selected['closed'],nemotron[0])
        self.assertEqual(selected['closed']['finalDisposition'],'FAIL_QUALIDADE')
        self.assertIs(selected['remaining'],muse[1])
        self.assertEqual(selected['remaining']['finalDisposition'],'PARCIAL')

    def test_repetitions_are_not_completed_by_another_model(self):
        n={'id':'a','pairs':[pair(1),pair(2)]}
        u={'id':'a','pairs':[pair(1)]}
        selected=m.select_primary_cases(['a'],{'a':'muse'},[
            {'id':'nemotron','caseResults':[n]},{'id':'muse','caseResults':[u]}])
        self.assertEqual(len(selected['a']['pairs']),1)
        self.assertNotEqual(m.disposition(selected['a']['pairs'],[]),'PASS_DELIMITADO')

    def test_same_model_rejected_config_is_separate(self):
        rejected={'id':'a','finalDisposition':'BLOQUEADO'}
        valid={'id':'a','finalDisposition':'PASS_DELIMITADO'}
        selected=m.select_primary_cases(['a'],{'a':'muse'},[
            {'id':'muse-rejected','caseResults':[rejected]},{'id':'muse','caseResults':[valid]}])
        self.assertIs(selected['a'],valid)
        with self.assertRaises(ValueError):
            m.select_primary_cases(['a'],{'a':'muse'},[{'id':'muse-rejected','caseResults':[rejected]}])

    def test_selection_digest_prevents_post_result_rewrite(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            selection={'frozenBeforeMuseInference':True,'mixedModelPairsAllowed':False,
                       'previousCohortRetainedInFull':True,'allUniqueCases':2,
                       'primaryModelByCase':{'closed':'nemotron','remaining':'muse'},'museCaseIds':['remaining']}
            sp=root/'selection.json'; pp=root/'plan.json'
            m.save(sp,selection)
            m.save(pp,{'selectionSha256':m.sha(sp),'closedCasesNotRepeated':['closed']})
            cfg={'selection_file':str(sp),'selection_plan':str(pp)}
            m.load_frozen_selection(cfg,{'closed':{},'remaining':{}})
            selection['primaryModelByCase']['closed']='muse'
            m.save(sp,selection)
            with self.assertRaises(ValueError):
                m.load_frozen_selection(cfg,{'closed':{},'remaining':{}})

    def test_model_and_config_metadata_are_not_hardcoded(self):
        c={'id':'a','native':'a','lean':'a'}
        cohort={'id':'muse','model':'meta/muse-ember-1.1:free','provider':'Meta',
                'inferenceConfigVersion':'muse-meta-mandatory-reasoning-default-v1'}
        result=m.summarize_case(c,None,{},cohort)
        self.assertEqual(result['model'],cohort['model'])
        self.assertEqual(result['provider'],'Meta')
        self.assertEqual(result['inferenceConfigVersion'],cohort['inferenceConfigVersion'])

    def test_cost_keeps_unknown_attempt_without_double_reasoning(self):
        cohort={'id':'muse','model':'meta/muse-ember-1.1:free','provider':'Meta','inferenceConfigVersion':'valid'}
        known={'counted':True,'generationId':'g1','usage':{'input':20,'output':9,'total':29,
               'reasoning':8,'cachedInput':4,'cost':0,'complete':True}}
        unknown={'counted':True,'generationId':None,'usage':{'input':None,'output':None,'total':None,
                 'reasoning':None,'cachedInput':None,'cost':None,'complete':False}}
        result=m.cohort_costs(cohort,[],[known,unknown],{'errors':[]},{})
        self.assertEqual(result['knownUsage']['total'],29)
        self.assertEqual(result['knownSubcounts']['reasoning'],8)
        self.assertEqual(result['unknownUsageAttempts'],1)
        self.assertFalse(result['economyPoolingAllowed'])

    def test_initial_recall_is_not_an_incorrect_answer(self):
        usage={'input':20,'output':9,'total':29,'reasoning':8,'cachedInput':4,'cost':0,'complete':True}
        task={'attempted':True,'traceValid':True,'terminal':True,'correct':True,'initialCorrect':False,
              'firstAnswerCorrect':True,'recalls':1,'answerRetries':0,'usageComplete':True,'elapsedSeconds':1}
        calls=[{'call':1,'counted':True,'usage':usage,'grade':None,'rawCorrect':False,'recalls':1,'errors':[]},
               {'call':2,'counted':True,'usage':usage,'grade':{'correct':True},'rawCorrect':True,'recalls':0,'errors':[]}]
        arm=m.arm_result([task],calls)
        self.assertEqual(arm['firstGenerationKinds'],{'correctAnswer':0,'incorrectAnswer':0,'recall':1,'unassessed':0})
        self.assertEqual(m.quality_text(arm),'1/1 → 1/1')
        self.assertEqual(arm['answerRetries'],0)


if __name__=='__main__':
    unittest.main()
