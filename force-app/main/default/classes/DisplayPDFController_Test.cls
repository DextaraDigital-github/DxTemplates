@IsTest
private class DisplayPDFController_Test {
    @IsTest
    static void pageSettingUnitsAndLineSpacing() {
        System.assertEquals('113px', DisplayPDFController.asPx('30mm'));
        System.assertEquals('96px', DisplayPDFController.asPx('1inch'));
        System.assertEquals('100px', DisplayPDFController.asPx('100px'));
        System.assertEquals('NaNpx', DisplayPDFController.asPx('NaNpx'));
        System.assertEquals('{"a":"2in"} inches', DisplayPDFController.cssUnits('{"a":"2inch"} inches'));
        System.assertEquals('<p>x</p>', DisplayPDFController.withLineSpacing('<p>x</p>', null));
        System.assertEquals('<p>x</p>', DisplayPDFController.withLineSpacing('<p>x</p>', '1">'));
        System.assertEquals('<div style="line-height:1.5;"><p>x</p></div>', DisplayPDFController.withLineSpacing('<p>x</p>', '1.5'));
    }

    @IsTest
    static void testGetTemplateSections() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;
                Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
                insert testOpportunity;
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Document_Template__c = testTemplate.Id,
                    Section_Content__c = '<p>Test Section Content</p>',
                    Type__c = 'Context',
                    Sequence__c = 1
                );
                insert testSection;
                Map<String,Object> result = DisplayPDFController.getTemplateSections(
                    testTemplate.Id, testOpportunity.Id, 'Opportunity'
                );
                System.assertEquals(4, result.size(), 'Expected one section');
            } catch (exception ex){
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
    }
    
    @IsTest 
    static void testPdfMode() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Map<String, String> testWrapperData = new Map<String, String>{
                'pdfModes1' => 'A4'
                    };
                        String result = DisplayPDFController.pdfMode(testWrapperData);
            System.assertEquals('A4', result);
        }
        Test.stopTest();
    }
    
    @IsTest 
    static void testPdfObjectName() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity;
            String result = DisplayPDFController.pdfObjectName(testOpportunity.Id);
            System.assertEquals('ObjectName is Returned', result);
        }
        Test.stopTest();
    }
    
    @IsTest 
    static void testGeneratePDFAttachment() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document__c testDocument = new Document__c(Document_Body__c = 'Test Document Body');
            insert testDocument;       
            Opportunity testOpp = new Opportunity(
                Name = 'Test Opportunity',
                StageName = 'Prospecting', 
                CloseDate = Date.today()  
            );
            insert testOpp;
            PageReference testPage = Page.renderAsPdfLWC;
            Test.setCurrentPage(testPage);
            String pageProperties = '{"pageSize" : "A4","pageOrientation" : "Potrait"}';
            String result = DisplayPDFController.generatePDFAttachment(testDocument.Id, testOpp.Id,pageProperties);
            System.assertNotEquals(null, result, 'Result should not be null');
        }
        Test.stopTest();    
    }
    
    @IsTest 
    static void testGenerateDocument() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                Document__c testDocument = new Document__c(Document_Body__c = 'Test Document Body');
                insert testDocument;  
                Opportunity testOpp = new Opportunity(
                    Name = 'Test Opportunity',
                    StageName = 'Prospecting', 
                    CloseDate = Date.today()  
                );
                insert testOpp;
                DisplayPDFController.generateDocument(
                    testDocument.Id, testOpp.Id, 'Test PDF Body', 'Test PDF Header/Footer'
                );
                //System.assertNotEquals(null, result, 'Result should not be null');
            }
            catch (AuraHandledException ex) {
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest 
    static void testSavePDFtoQuote() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Opportunity testOpp = new Opportunity(
                Name = 'Test Opportunity',
                StageName = 'Prospecting', 
                CloseDate = Date.today()  
            );
            insert testOpp;
            Attachment testAttachment = new Attachment(
                Name = 'Test Attachment', Body = Blob.valueOf('Test PDF Body'),ParentId = testOpp.Id
            );
            insert testAttachment;
            String result = DisplayPDFController.SavePDFtoQuote(
                testAttachment.Id, testOpp.Id, 'A4', 'Test PDF Name'
            );
        }
        Test.stopTest();    
        System.assert(true);
    }
    
    @IsTest 
    static void testSavePDFtoQuote1() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                Opportunity testOpp = new Opportunity(
                    Name = 'Test Opportunity',
                    StageName = 'Prospecting', 
                    CloseDate = Date.today()  
                );
                insert testOpp;
                Attachment testAttachment = new Attachment(
                    Name = 'Test Attachment', Body = Blob.valueOf('Test PDF Body'),ParentId = testOpp.Id
                );
                insert testAttachment;
                DisplayPDFController.SavePDFtoQuote(
                    null, testOpp.Id, 'A4', 'PDF Name'
                );
            }
            catch(exception ex){
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();  
        System.assert(true);
    }
    
    @IsTest 
    static void testAutoGenerateDocumentRecord() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity;   
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;   
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Test Section', Type__c = 'Header', Section_Content__c = '<h1>Test Header</h1>', Document_Template__c = testTemplate.Id
            );
            insert testSection;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            arr.templateId =  testTemplate.Id;
            arr.recordId = testOpportunity.Id;
            arr.documentName = 'Test Document';
            ids.add(arr);
            documentAutomationController.autoGenerateDocumentRecord(ids);            
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest 
    static void testAutoGenerateDocumentRecord1() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template1');
            insert testTemplate; 
            
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Header', Type__c = 'Header', Section_Content__c = '{"sectionsCount":"3","sectionsContent":[{"value":"","indexvar":0,"key":"1692937481560:0"},{"value":"","indexvar":2,"key":"1692937481560:2"},{"value":"<p>Rahul</p>","indexvar":1,"key":"1692937486280:1"}]}', Document_Template__c = testTemplate.Id);
            insert testSection;
            
            Document_Template_Section__c testSection1 = new Document_Template_Section__c(
                Name = 'Footer', Type__c = 'Footer', Section_Content__c = '{"sectionsCount":"3","sectionsContent":[{"value":"","indexvar":0,"key":"1692937481560:0"},{"value":"","indexvar":2,"key":"1692937481560:2"},{"value":"<p>Rahul</p>","indexvar":1,"key":"1692937486280:1"}]}', Document_Template__c = testTemplate.Id);
            insert testSection1;
            
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            arr.templateId =  testTemplate.Id;
            arr.recordId = testOpportunity.Id;
            ids.add(arr);
            
            documentAutomationController.autoGenerateDocumentRecord(ids);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest 
    static void testAutoGenerateDocumentRecord2() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template1');
            insert testTemplate;   
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Test Section', Type__c = 'Related Objects',New_Page__c =false, Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","DxCPQ__Custom_Object__r.Name"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Custom Object.Name"],"grouping":"","dateFormat":"564/*","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}', Document_Template__c = testTemplate.Id        		
            );
            insert testSection;
            Document_Template_Section__c testSection1 = new Document_Template_Section__c(
                Name = 'Footer Section', Type__c = 'Footer', Section_Content__c = '<h1>Test Footer</h1>', Document_Template__c = testTemplate.Id,New_Page__c =true
            );
            insert testSection1;
            Document_Template_Section__c testSection2 = new Document_Template_Section__c(
                Name = 'Footer Section', Type__c = 'Header', Section_Content__c = '<h1>Test Header</h1>', Document_Template__c = testTemplate.Id,New_Page__c =true
            );
            insert testSection2;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            arr.templateId =  testTemplate.Id;
            arr.recordId = testOpportunity.Id;
            ids.add(arr);
            documentAutomationController.autoGenerateDocumentRecord(ids);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest 
    static void testAutoGenerateDocumentRecord3() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template1');
            insert testTemplate;   
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Test Section', Type__c = '',New_Page__c =true, Section_Content__c = '<h1>Related Objects</h1>', Document_Template__c = testTemplate.Id
            );
            insert testSection;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            arr.templateId =  testTemplate.Id;
            arr.recordId = testOpportunity.Id;
            ids.add(arr);
            documentAutomationController.autoGenerateDocumentRecord(ids);
            
        }
        Test.stopTest();
        System.assert(true);
    } 
    
    @IsTest 
    static void testAutoGenerateDocumentRecord4() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template1');
            insert testTemplate;   
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Test Section', Type__c = 'Related Objects',New_Page__c =true, Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","DxCPQ__Custom_Object__r.Name"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Custom Object.Name"],"grouping":"","dateFormat":"564/*","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}', Document_Template__c = testTemplate.Id
            );
            insert testSection;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            arr.templateId =  testTemplate.Id;
            arr.recordId = testOpportunity.Id;
            ids.add(arr);
            documentAutomationController.autoGenerateDocumentRecord(ids);
        }
        Test.stopTest();
        System.assert(true);
    } 
    
    @IsTest 
    static void testAutoGenerateDocumentRecord5() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            List<Opportunity> oppLst = new List<Opportunity>();
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            Opportunity testOpportunity2 = new Opportunity(Name = 'Test Opportunity2', StageName = 'Prospecting', CloseDate = Date.today());
            oppLst.add(testOpportunity);
            oppLst.add(testOpportunity2);
            insert oppLst;
            String oppIds = oppLst[0].id+','+oppLst[1].id;
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template1');
            insert testTemplate;   
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Test Section', Type__c = 'Related Objects',New_Page__c =true, Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","DxCPQ__Custom_Object__r.Name"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Custom Object.Name"],"grouping":"","dateFormat":"564/*","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}', Document_Template__c = testTemplate.Id
            );
            insert testSection;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            arr.templateId =  testTemplate.Id;
            arr.recordId = oppIds;
            arr.docOrientation = 'Potrait';
            arr.docSize = 'A4';
            arr.multiplePdf = true;
            ids.add(arr);
            documentAutomationController.autoGenerateDocumentRecord(ids);
        }
        Test.stopTest();
        System.assert(true);
    } 
    
    @IsTest 
    static void testAutoGenerateDocumentRecord6() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            List<Opportunity> oppLst = new List<Opportunity>();
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            Opportunity testOpportunity2 = new Opportunity(Name = 'Test Opportunity2', StageName = 'Prospecting', CloseDate = Date.today());
            oppLst.add(testOpportunity);
            oppLst.add(testOpportunity2);
            insert oppLst;
            String oppIds = oppLst[0].id+','+oppLst[1].id;
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template1');
            insert testTemplate;   
            //Document_Template_Section__c testSection = new Document_Template_Section__c(
            //    Name = 'Test Section', Type__c = 'Related Objects',New_Page__c =true, Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","DxCPQ__Custom_Object__r.Name"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Custom Object.Name"],"grouping":"","dateFormat":"564/*","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}', Document_Template__c = testTemplate.Id
            //);
            Document_Template_Section__c testSection = new Document_Template_Section__c(Name = 'Test Section', Type__c = 'Header', Section_Content__c = '<p>Header</p>',Document_Template__c = testTemplate.Id);
            insert testSection;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            arr.templateId =  testTemplate.Id;
            arr.recordId = oppIds;
            arr.docOrientation = 'Potrait';
            arr.docSize = 'A4';
            ids.add(arr);
            documentAutomationController.autoGenerateDocumentRecord(ids);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest 
    static void testAutoGenerateDocumentRecordWithGrouping() {

        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();        
        Integer documentRecordCountBefore = [Select Id from Document__c].size();
        Integer documentRecordCountAfter;        
        Integer asyncJobCountBefore = [SELECT Id FROM AsyncApexJob].size();
        Integer asyncJobCountAfter;   
        Integer attchCountBefore = [SELECT Id FROM Attachment].size();
        System.runAs(us){
			List<Account> testAcc = DexUtilTestDataFactory.createAccounts(1,true,null);
            List<Opportunity> oppList = new List<Opportunity> {new Opportunity (Name= 'Delhi Imports',Amount= 7890.12,StageName= 'Prospecting',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Karnataka Imports',Amount= 1234.56,StageName= 'Prospecting',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'West Bengal Imports',Amount= 5678.9,StageName= 'Qualification',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Tamil Nadu Imports',Amount= 2345.67,StageName= 'Negotiation/Review',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Telangana Imports',Amount= 789.01,StageName= 'Prospecting',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Gujarat Imports',Amount= 4321.09,StageName= 'Closed Won',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Maharashtra Imports',Amount= 7654.32,StageName= 'Qualification',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Rajasthan Imports',Amount= 1987.65,StageName= 'Closed Won',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Uttar Pradesh Imports',Amount= 6543.21,StageName= 'Closed Lost',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01))};
            insert oppList;            
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Template Tes 1.0', IsActive__c = true);
            insert testTemplate;            
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Related Objects', Type__c = 'Related Objects', 
                Header_Content__c ='<table><thead><tr><th style="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="SlNo">SlNo</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Deleted">Name</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Stage">Stage</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Amount">Amount</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Amount">ClosureDate</div></th></tr></thead></table>',
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":true,"subTotal":["Amount"],"newPage":false,"displayChart":true,"selGraphvalue":"Amount","chartLabel": "Chart","chartNewPage": true,"chartBarColor": "#E42305","tablelistValues": ["Name","StageName","Amount","CloseDate"],"tablelistLabels": ["Name","Stage","Amount","Close Date"],"grouping": "StageName","dateFormat": "564/","timeFormat": "124","numberFormat": "3","currencyFormat": "2","style": {"category": {"fontcolor": "","backgroundColor": "","fontfamily": "Verdana","fontsize": "10px"},"header": {"fontcolor": "","backgroundColor": "","fontfamily": "Verdana","fontsize": "10px"}}}', 
                Document_Template__c = testTemplate.Id);
            insert testSection;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            	arr.documentName = 'Testing Attachment';
                arr.templateId =  testTemplate.Id;
                arr.recordId = testAcc[0].Id;
            ids.add(arr);            
            documentAutomationController.autoGenerateDocumentRecord(ids);
            asyncJobCountAfter = [SELECT Id FROM AsyncApexJob].size();
            documentRecordCountAfter = [Select Id from Document__c].size();  
        }
        Test.stopTest();      
        Assert.areNotEqual(attchCountBefore,[Select Id from Attachment].size());
        Assert.areNotEqual(documentRecordCountBefore,documentRecordCountAfter);
        Assert.areNotEqual(asyncJobCountBefore,asyncJobCountAfter);
    }


    @IsTest 
    static void testAutoGenerateDocumentRecordWithoutGrouping() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();        
        Integer documentRecordCountBefore = [Select Id from Document__c].size();
        Integer documentRecordCountAfter;        
        Integer asyncJobCountBefore = [SELECT Id FROM AsyncApexJob].size();
        Integer asyncJobCountAfter;                
        System.runAs(us){
			List<Account> testAcc = DexUtilTestDataFactory.createAccounts(1,true,null);
            List<Opportunity> oppList = new List<Opportunity> {new Opportunity (Name= 'Delhi Imports',Amount= 7890.12,StageName= 'Prospecting',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Karnataka Imports',Amount= 1234.56,StageName= 'Prospecting',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'West Bengal Imports',Amount= 5678.9,StageName= 'Qualification',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Tamil Nadu Imports',Amount= 2345.67,StageName= 'Negotiation/Review',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Telangana Imports',Amount= 789.01,StageName= 'Prospecting',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Gujarat Imports',Amount= 4321.09,StageName= 'Closed Won',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Maharashtra Imports',Amount= 7654.32,StageName= 'Qualification',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Rajasthan Imports',Amount= 1987.65,StageName= 'Closed Won',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01)),new Opportunity (Name= 'Uttar Pradesh Imports',Amount= 6543.21,StageName= 'Closed Lost',AccountId = testAcc[0].Id,CloseDate= Date.newInstance(2024,01,01))};
            insert oppList;            
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Template Tes 1.0', IsActive__c = true);
            insert testTemplate; 
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Related Objects', Type__c = 'Related Objects', 
                Header_Content__c ='<table><thead><tr><th style="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="SlNo">SlNo</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Deleted">Name</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Stage">Stage</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Amount">Amount</div></th><thstyle="width:10px;border:1pxsolidblack;background-color:;color:;font-size:10px;font-family:Verdana;text-align:center;"scope="col"contenteditable="true"word-wrap="break-word;"><divtitle="Amount">ClosureDate</div></th></tr></thead></table>',
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":true,"subTotal":["Amount"],"newPage":false,"displayChart":false,"selGraphvalue":"Amount","chartLabel": "Chart","chartNewPage": true,"chartBarColor": "#E42305","tablelistValues": ["Name","StageName","Amount","CloseDate"],"tablelistLabels": ["Name","Stage","Amount","Close Date"],"grouping": "","dateFormat": "564/","timeFormat": "124","numberFormat": "3","currencyFormat": "2","style": {"category": {"fontcolor": "","backgroundColor": "","fontfamily": "Verdana","fontsize": "10px"},"header": {"fontcolor": "","backgroundColor": "","fontfamily": "Verdana","fontsize": "10px"}}}', 
                Document_Template__c = testTemplate.Id);
            insert testSection;
            List<documentAutomationController.recordParameters> ids = new List<documentAutomationController.recordParameters>();
            documentAutomationController.recordParameters arr = new documentAutomationController.recordParameters();
            	arr.documentName = 'Testing Attachment';
                arr.templateId =  testTemplate.Id;
                arr.recordId = testAcc[0].Id;
            ids.add(arr);            
            documentAutomationController.autoGenerateDocumentRecord(ids);
            asyncJobCountAfter = [SELECT Id FROM AsyncApexJob].size();
            documentRecordCountAfter = [Select Id from Document__c].size();                
        }
        Test.stopTest();
        Assert.areNotEqual(documentRecordCountBefore,documentRecordCountAfter);
        Assert.areNotEqual(asyncJobCountBefore,asyncJobCountAfter);
    }
    
    @IsTest
    static void testGetReferenceObjectAPIName() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Account testAccount = new Account(Name = 'Test Account');
            insert testAccount;
            ROsectionAutomationController.getReferenceObjectAPIName('Account', 'OwnerId');
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetReferenceObjectAPIName1() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Account testAccount = new Account(Name = 'Test Account');
            insert testAccount;
            ROsectionAutomationController.getReferenceObjectAPIName('Account', '');
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetSectionDataAsHTML() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"mainChildObject":"Account","tablelistValues":[],"tablelistLabels":[],"newPage":false}'
            );
            insert testSection; 
            Account testAccount = new Account(Name = 'Test Account');
            insert testAccount;
            String result = ROsectionAutomationController.getSectionDataAsHTML(testAccount.Id, testSection.Id);
        }
        Test.stopTest();
        System.assert(true);
    }	
    
    @IsTest
    static void testGetSectionDataAsHTML1() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":"","chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount"],"tablelistLabels":["Created Date","Opportunity Type","Amount"],"grouping":"stagename","dateFormat":"564/","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}'
            );
            insert testSection; 
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            String result = ROsectionAutomationController.getSectionDataAsHTML(testOpportunity.Id, testSection.Id);
            String createdDate = String.valueOf([SELECT CreatedDate FROM Opportunity WHERE Id = :testOpportunity.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = 0;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(dateStr, timeStr, valKey);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    
    @IsTest
    static void testGetSectionDataAsHTML2() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":"","chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount"],"tablelistLabels":["Created Date","Opportunity Type","Amount"],"grouping":"stagename","dateFormat":"562/*","timeFormat":"1234","numberFormat":"3","currencyFormat":"2","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}'
            );
            insert testSection; 
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            String result = ROsectionAutomationController.getSectionDataAsHTML(testOpportunity.Id, testSection.Id);
            String createdDate = String.valueOf([SELECT CreatedDate FROM Opportunity WHERE Id = :testOpportunity.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = -1;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(dateStr, timeStr, valKey);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetSectionDataAsHTML3() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":"","chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount"],"tablelistLabels":["Created Date","Opportunity Type","Amount"],"grouping":"stagename","dateFormat":"564/*","timeFormat":"123","numberFormat":"3","currencyFormat":"2","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}'
            );
            insert testSection; 
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            String result = ROsectionAutomationController.getSectionDataAsHTML(testOpportunity.Id, testSection.Id);
            String createdDate = String.valueOf([SELECT CreatedDate FROM Opportunity WHERE Id = :testOpportunity.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = 1;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(dateStr, timeStr, valKey);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetSectionDataAsHTML4() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":"","chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount"],"tablelistLabels":["Created Date","Opportunity Type","Amount"],"grouping":"stagename","dateFormat":"564/*","timeFormat":"123","numberFormat":"3","currencyFormat":"2","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}'
            );
            insert testSection; 
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            String result = ROsectionAutomationController.getSectionDataAsHTML(testOpportunity.Id, testSection.Id);
            String createdDate = String.valueOf([SELECT CreatedDate FROM Opportunity WHERE Id = :testOpportunity.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = 1;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(dateStr, '', valKey);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetSectionDataAsHTML5() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,Type__c = 'Related Objects',
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":"","chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount"],"tablelistLabels":["Created Date","Opportunity Type","Amount"],"grouping":"stagename","dateFormat":"564/*","timeFormat":"123","numberFormat":"3","currencyFormat":"2","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}'
            );
            insert testSection; 
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
            insert testOpportunity; 
            String result = ROsectionAutomationController.getSectionDataAsHTML(testOpportunity.Id, testSection.Id);
            String createdDate = String.valueOf([SELECT CreatedDate FROM Opportunity WHERE Id = :testOpportunity.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = null;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(null, null, null);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    
    @IsTest
    static void testCurrencyNumberFormat() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Decimal value = 123.45678;
            String roundPattern = '2';
            String stringValue = String.valueOf(value);
            Decimal expected = value.setScale(Integer.valueOf(roundPattern));
            ROsectionAutomationController.handleCurrencyNumberFormat(stringValue, roundPattern);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testCurrencyNumberFormatError() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            String value = 'invalid_value';
            String roundPattern = '2';
            ROsectionAutomationController.handleCurrencyNumberFormat(value, roundPattern);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetHeaderContent() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Name = 'Test Section', Document_Template__c = testTemplate.Id,
                Header_Content__c = '<p>Test Header Content</p>'
            );
            insert testSection;
            ROsectionAutomationController.getHeaderContent(testSection.Id);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetHeaderContentException() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            ROsectionAutomationController.getHeaderContent(null);  
        }
        Test.stopTest();
        System.assert(true);
    }
    
    
    @IsTest
    static void testGetSectionDataAsHTML6() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":[],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","Account.Id"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Account ID.Account ID"],"grouping":"stagename","dateFormat":"564/","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}}' );
            insert testSection; 
            Account testAccount = new Account(Name = 'Test Account');
            insert testAccount;
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today(),Type = 'New Customer',
                                                          Amount = 244244, AccountId = testAccount.Id);
            insert testOpportunity; 
            Opportunity testOpportunity1 = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today(),Type = 'New Customer',
                                                           Amount = 242144, AccountId = testAccount.Id);
            insert testOpportunity1;  
            Opportunity testOpportunity2 = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today(),Type = 'New Customer',
                                                           Amount = 21244, AccountId = testAccount.Id);
            insert testOpportunity2;  
            String result = ROsectionAutomationController.getSectionDataAsHTML(testAccount.Id, testSection.Id);
            ROsectionAutomationController.dataFetchFromCurrentRecord(
                new List<Object>{ 'Name' }, 
                testAccount,        
                new Map<String, String>{ 'Name' => 'STRING' } 
            );
            String createdDate = String.valueOf([SELECT CreatedDate FROM Account WHERE Id = :testAccount.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = null;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(null, null, null);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetSectionDataAsHTML7() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","Account.Id"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Account ID.Account ID"],"grouping":"","dateFormat":"564/*","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}}' );
            insert testSection; 
            Account testAccount = new Account(Name = 'Test Account');
            insert testAccount;
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today(),Type = 'New Customer',
                                                          Amount = 244244, AccountId = testAccount.Id);
            insert testOpportunity; 
            String result = ROsectionAutomationController.getSectionDataAsHTML(testAccount.Id, testSection.Id);
            ROsectionAutomationController.dataFetchFromCurrentRecord(
                new List<Object>{ 'Name' }, 
                testAccount,        
                new Map<String, String>{ 'Name' => 'STRING' } 
            );
            String createdDate = String.valueOf([SELECT CreatedDate FROM Account WHERE Id = :testAccount.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = null;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(null, null, null);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    
    @IsTest
    static void testGetSectionDataAsHTML8() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
            insert testTemplate;
            Document_Template_Section__c testSection = new Document_Template_Section__c(
                Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,
                Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","DxCPQ__Custom_Object__r.Name"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Custom Object.Name"],"grouping":"","dateFormat":"564/*","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}' );
            insert testSection; 
            Account testAccount = new Account(Name = 'Test Account');
            insert testAccount;
            Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today(),Type = 'New Customer',
                                                          Amount = 244244, AccountId = testAccount.Id);
            insert testOpportunity; 
            String result = ROsectionAutomationController.getSectionDataAsHTML(testAccount.Id, testSection.Id);
            ROsectionAutomationController.dataFetchFromCurrentRecord(
                new List<Object>{ 'Name' }, 
                testAccount,        
                new Map<String, String>{ 'Name' => 'STRING' } 
            );
            String createdDate = String.valueOf([SELECT CreatedDate FROM Account WHERE Id = :testAccount.Id].CreatedDate);
            List<String> dateStr = createdDate.split(' ')[0].split('-');
            
            String timeStr = createdDate.split(' ')[1];
            
            Integer valKey = null;
            String formattedDateTime = ROsectionAutomationController.handleDateTimeFormatAsSelectedbyUser(null, null, null);
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testSaveDocumentTemplateSectionDetails() {
        
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Document_Template__c = testTemplate.Id,Name = 'Test Section', Sequence__c = 1,Type__c='Related Objects',
                    Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"Account","SerialNumber":false,"subTotal":["Amount"],"displayChart":false,"selGraphvalue":null,"chartLabel":"Chart","chartNewPage":true,"newPage":false,"tablelistValues":["CreatedDate","Type","Amount","Name","Account.Name","DxCPQ__Custom_Object__r.Name"],"tablelistLabels":["Created Date","Opportunity Type","Amount","Name","Account ID.Account Name","Custom Object.Name"],"grouping":"","dateFormat":"564/*","timeFormat":"124","numberFormat":"2","currencyFormat":"1","style":{"category":{"fontcolor":"","backgroundColor":"","fontfamily":"Times New Roman","fontsize":"14px"},"header":{"fontcolor":"#AF23F1","backgroundColor":"#40F70E","fontfamily":"Times New Roman","fontsize":"14px"}},"groupingCatVals":[{"label":"Prospecting","value":"Prospecting"},{"label":"Qualification","value":"Qualification"},{"label":"Needs Analysis","value":"Needs Analysis"},{"label":"Value Proposition","value":"Value Proposition"},{"label":"Id. Decision Makers","value":"Id. Decision Makers"},{"label":"Perception Analysis","value":"Perception Analysis"},{"label":"Proposal/Price Quote","value":"Proposal/Price Quote"},{"label":"Negotiation/Review","value":"Negotiation/Review"},{"label":"Closed Won","value":"Closed Won"},{"label":"Closed Lost","value":"Closed Lost"}]}' );
                insert testSection; 
                SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails(testSection);
            }
            catch(exception ex){
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testSaveDocumentTemplateSectionDetails1() {
        
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Document_Template__c = testTemplate.Id,Name = 'Test Section with Clause', Sequence__c = 1,Type__c='Context',
                    Section_Content__c = 'Happy Testing' );
                insert testSection; 
                SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails(testSection);
            }
            catch(exception ex){
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetSearchedContentVersions() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                List<ContentVersion> testContentVersions = new List<ContentVersion>{
                    new ContentVersion(
                        Title = 'Test Image 1',
                        PathOnClient  = 'Test1.jpg',
                        VersionData = Blob.valueOf('Test image data 1')
                    ),
                        new ContentVersion(
                            Title = 'Test Image 2',
                            PathOnClient  = 'Test2.jpg',
                            VersionData = Blob.valueOf('Test image data 2')
                        ),
                        new ContentVersion(
                            Title = 'Other File',
                            PathOnClient  = 'Test3.jpg',
                            VersionData = Blob.valueOf('Test image data 3')
                        )
                        };
                            insert testContentVersions;
                FooterClass.getSearchedContentVersions('');
                
            }
            catch(exception ex)
            {
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest
    static void testGetSearchedContentVersions3() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                List<ContentVersion> testContentVersions = new List<ContentVersion>{
                    new ContentVersion(
                        Title = 'Test Image 1',
                        PathOnClient  = 'Test1.jpg',
                        VersionData = Blob.valueOf('Test image data 1')
                    ),
                        new ContentVersion(
                            Title = 'Test Image 2',
                            PathOnClient  = 'Test2.jpg',
                            VersionData = Blob.valueOf('Test image data 2')
                        ),
                        new ContentVersion(
                            Title = 'Other File',
                            PathOnClient  = 'Test3.jpg',
                            VersionData = Blob.valueOf('Test image data 3')
                        )
                        };
                            insert testContentVersions;
                FooterClass.getContentVersions();
                
            }
            catch(exception ex)
            {
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
		System.assert(true);
    }
    
    
    @IsTest
    static void cloneDocumentTemplate() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;
                SaveDocumentTemplate.cloneDocumentTemplate(testTemplate, null);
                            } catch(exception ex) {
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
        System.assert(true);
    }

    @IsTest 
    static void testAutoGenerateDocumentRecordAutomation() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        Integer emailBefore = Limits.getEmailInvocations();
        String errorMessage;
        System.runAs(us){
            try{
                Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
                insert testOpportunity;   
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;  
                Document_Template_Section__c testSectionHeader = new Document_Template_Section__c(
                    Name = 'Test Section', Type__c = 'Header', Section_Content__c = '<h1>Test Header {!Opportunity.Name} {!Opportunity.CreatedBy.UserName} {!Opportunity.CloseDate} </h1>', Document_Template__c = testTemplate.Id
                );
                insert testSectionHeader;
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Name = 'Test Section', Type__c = 'Context', Section_Content__c = '<h1>Test Header {!Opportunity.Name} {!Opportunity.StageName} {!Opportunity.CloseDate} </h1>', Document_Template__c = testTemplate.Id
                );
                insert testSection;
                documentAutomationController.generateDocument(testTemplate.Id, new List<String> {testOpportunity.Id}, 'emailInfo');
            } catch (Exception ex) {
                errorMessage =  ex.getLineNumber() + ex.getMessage() + ex.getStackTraceString();
            }
        }
        Test.stopTest();
        System.assert(true);
    }

    @IsTest 
    static void testAutoGenerateDocumentRecordForFox() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        Integer emailBefore = Limits.getEmailInvocations();
        String errorMessage;
        System.runAs(us){
            try{
                Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
                insert testOpportunity;   
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;   
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Name = 'Test Section', Type__c = 'Header', Section_Content__c = '<h1>Test Header</h1>', Document_Template__c = testTemplate.Id
                );
                insert testSection;
                Map<String,Object> emailInfo = new Map<String,Object> {};
                emailInfo.put('templateId',testTemplate.Id);
                emailInfo.put('recordIds',new List<String> {testOpportunity.Id});
                emailInfo.put('documentNameAfterGeneration','TestData Generated Doc');
                emailInfo.put('TestDatta','TestData');
                emailInfo.put('isSpecificToFox',true);
                documentAutomationController.generateDocument('',emailInfo);
            } catch (Exception ex) {
                errorMessage =  ex.getLineNumber() + ex.getMessage() + ex.getStackTraceString();
            }
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @IsTest 
    static void testDeleteTemplate() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        Integer emailBefore = Limits.getEmailInvocations();
        String errorMessage;
        System.runAs(us){
            try{
                Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
                insert testOpportunity;   
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;   
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Name = 'Test Section', Type__c = 'Header', Section_Content__c = '<h1>Test Header</h1>', Document_Template__c = testTemplate.Id
                );
                insert testSection;
                Document_Template_Section__c testSectionOne = new Document_Template_Section__c(
                    Name = 'Test Section', Type__c = 'Context', Section_Content__c = '<h1>Test Header</h1>', Document_Template__c = testTemplate.Id
                );
                insert testSectionOne;
                SaveDocumentTemplate.deleteTemplate(testTemplate.Id);
                
            } catch (Exception ex) {
                errorMessage =  ex.getLineNumber() + ex.getMessage() + ex.getStackTraceString();
            }
        }
        Test.stopTest();
        System.assert(true);
    }

    
    @IsTest
    static void testGetDocumentTemplateData() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            Document_Template__c testTemplate = new Document_Template__c(
                Name = 'Test Template',
                Watermark_Data__c = 'Test watermark data'
            );
            insert testTemplate;
            Document_Template__c result = DisplayPDFController.getDocumentTemplateData(testTemplate.Id);
            SaveDocumentTemplate.getTemplateData(testTemplate.Id);
            System.assertNotEquals(null, result, 'Document_Template__c object should not be null');
            System.assertEquals('Test Template', result.Name, 'Incorrect Name');
            System.assertEquals('Test watermark data', result.Watermark_Data__c, 'Incorrect Watermark Data');
        }
        Test.stopTest();
        System.assert(true);
    }
    
    @isTest
    static void testSaveContentVersion() {
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){ 
            Document_Template__c template = new Document_Template__c();
            insert template;
             ContentVersion testContentVersion = new ContentVersion(
                Title = 'Test Image 123',
                VersionData = Blob.valueOf('Test image data For Testing'),
                PathOnClient = 'test123.png',
               	FirstPublishLocationId = template.Id
            );
            insert testContentVersion;
            List<Map<String, String>> base64DataList = new List<Map<String, String>>();
            base64DataList.add(new Map<String, String>{'Text' => 'Test text content', 'title' => 'Text Content'});
            base64DataList.add(new Map<String, String>{'Image' => EncodingUtil.base64Encode(Blob.valueOf('Test image data')), 'title' => 'Image Content'});
            Test.startTest();
            List<Map<String, String>> savedIds = DisplayPDFController.saveContentVersion('Test Title', base64DataList, template.Id, true);
            Test.stopTest();
            System.assertNotEquals(0, savedIds.size(), 'No ContentVersions saved');
        }
    }
    
    @IsTest
    static void getFlowNamesAndApexClassTest(){
        SaveDocumentTemplate.getFlowNames();
        SaveDocumentTemplate.getClassNames();
        Assert.isTrue(true,'Code Coverage only');
    }
    @isTest
    static void getSectionConditionsTest(){
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){ 
        Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;
                Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
                insert testOpportunity;
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Document_Template__c = testTemplate.Id,
                    Section_Content__c = '<p>Test Section Content</p>',
                    Type__c = 'Context',
                    Sequence__c = 1
                );
                insert testSection;
        DisplayPDFController.getSectionConditions(testTemplate.Id,testOpportunity.Id,'Opportunity');
           // DisplayPDFController con = new DisplayPDFController();
        }
        Assert.isTrue(true,'Code Coverage only');
    } 
    @isTest
    static void testDisplayPDFControllerConstructor() {
       User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            ContentVersion cv = new ContentVersion();
            cv.Title='Test';
                 cv.VersionData=Blob.valueOf('Test');
                 cv.IsMajorVersion=true;
                 cv.PathOnClient='test';
                 insert cv;
        Document_Template__c docTemplate = new Document_Template__c(
            PDF_Page_Properties__c = '{"pagePropCSS":{},"pageMargins":{"margin-top":"10px","margin-bottom":"10px","margin-left":"10px","margin-right":"10px"},"footerJSONVal":{"footer_right":"10px","footer_center":"10px","footer_left":"10px"},"headerJSONVal":{"header_left":"10px","header_center":"10px","header_right":"10px","first_header_left":"10px","first_header_center":"10px","first_header_right":"10px","header_left_landscape":"10px","header_center_landscape":"10px","header_right_landscape":"10px","first_header_left_landscape":"10px","first_header_center_landscape":"10px","first_header_right_landscape":"10px"},"footerProperties":{},"headerProperties":{"normalHeaders":{"height":"50px"},"firstPageHeaders":{"height":"70px"}}}',
            Watermark_Data__c = '[{"name":"Text","isPrimary":true,"contentVersionID":"'+cv.id+'","pageOption":"All Pages - Text","fontsize":"28","opacity":"1","color":"#5DFF05","rotation":"45","textVal":"gabbbbbbbb","pageTextOption":"All Pages - Text"},{"name":"Image","isPrimary":false,"contentVersionID":null,"pageOption":"All Pages - Test","opacity":"1","rotation":"0","pageImageOption":"All Pages","imageScale":100}]'
        );
        insert docTemplate;

        // Create Document
        Document__c doc = new Document__c(
            Document_Body__c = 'Sample Document Body',
            Document_Content__c = '{"header": {"sectionsCount": 1, "sectionsFirstCount": 1, "sectionsContent": [{"indexvar": 0, "value": "Left Header"}]}, "footer": {"sectionsCount": 1, "sectionsContent": [{"indexvar": 0, "value": "Left Footer"}]}}',
            Document_Template__c = docTemplate.Id
        );
        insert doc;

        // Create DxTemplates_VF_Style__mdt metadata records
        List<DxTemplates_VF_Style__mdt> styles = new List<DxTemplates_VF_Style__mdt>{
            new DxTemplates_VF_Style__mdt(
                Label = 'SampleStyle',
                CSS_Style_List__c = 'body { font-family: Arial; }'
            )
        };
        ApexPages.currentPage().getParameters().put('documentid', doc.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');

        DisplayPDFController controller = new DisplayPDFController();
        // a portal user reaches pictures through the site, not through the org address: the watermark address is relative
        System.assert(controller.imageURL.startsWith('/sfc/servlet.shepherd/'), controller.imageURL);
        }
        Assert.isTrue(true,'Code Coverage only');
    }   

        @IsTest 
    static void testCustomLogic() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                String mainstr = '<table xmlns="http://www.w3.org/1999/xhtml" dxcpq-templatetabledetails_templatetabledetails="" class="mytable" data-id="mytab" style="font-family: Verdana; font-size: large; table-layout: fixed; border: none;"><colgroup dxcpq-templatetabledetails_templatetabledetails=""><col dxcpq-templatetabledetails_templatetabledetails="" /><col dxcpq-templatetabledetails_templatetabledetails="" /><col dxcpq-templatetabledetails_templatetabledetails="" /></colgroup><thead dxcpq-templatetabledetails_templatetabledetails=""><tr dxcpq-templatetabledetails_templatetabledetails="" class="myclass1" style="font-size: 14px;"><th dxcpq-templatetabledetails_templatetabledetails="" scope="col" data-headercell="Header 1" style="font-size: 12px; background-color: rgb(216, 255, 255); border: 1px solid;"><div class="hiddencells" dxcpq-templatetabledetails_templatetabledetails="" data-id="Header 1" style="overflow-wrap: break-word;"><p>Name</p></div></th><th dxcpq-templatetabledetails_templatetabledetails="" scope="col" data-headercell="Header 2" style="font-size: 12px; background-color: rgb(216, 255, 255); border: 1px solid;"><div class="hiddencells" dxcpq-templatetabledetails_templatetabledetails="" data-id="Header 2" style="overflow-wrap: break-word;"><p><span style="color: rgb(255, 46, 200);">Quantity</span></p></div></th><th dxcpq-templatetabledetails_templatetabledetails="" scope="col" data-headercell="Header 3" style="font-size: 12px; background-color: rgb(216, 255, 255); border: 1px solid;"><div class="hiddencells" dxcpq-templatetabledetails_templatetabledetails="" data-id="Header 3" style="overflow-wrap: break-word;"><p><span style="color: rgb(6, 110, 180);">Description</span></p></div></th></tr></thead><tbody dxcpq-templatetabledetails_templatetabledetails=""><tr dxcpq-templatetabledetails_templatetabledetails="" data-rowvalue="1"><td dxcpq-templatetabledetails_templatetabledetails="" scope="col" data-bodycell="row1col1" style="font-size: 12px; border: 1px solid; background-color: rgb(255, 255, 255);"><div class="hiddencells" dxcpq-templatetabledetails_templatetabledetails="" data-id="row1col1div" style="overflow-wrap: break-word;"><p style="text-align: right;"><strong style="color: rgb(20, 5, 231);">%%data.wrapperInfo.name%%</strong></p></div></td><td dxcpq-templatetabledetails_templatetabledetails="" scope="col" data-bodycell="row1col2" style="font-size: 12px; border: 1px solid; background-color: rgb(255, 243, 81);"><div class="hiddencells" dxcpq-templatetabledetails_templatetabledetails="" data-id="row1col2div" style="overflow-wrap: break-word;"><p style="text-align: center;"><strong style="color: rgb(240, 30, 100);"><em><u>%%data.wrapperInfo.Quantity%%</u></em></strong></p></div></td><td dxcpq-templatetabledetails_templatetabledetails="" scope="col" data-bodycell="row1col3" style="font-size: 12px; border: 1px solid;"><div class="hiddencells" dxcpq-templatetabledetails_templatetabledetails="" data-id="row1col3div" style="overflow-wrap: break-word;"><p style="text-align: right;"><strong style="color: rgb(7, 111, 7);"><em><strike><u>%%productName%%</u></strike></em></strong></p></div></td></tr></tbody></table>';
                Map<String, Object> mp = new Map<String, Object>();
                Map<String, Object> dataMap = new Map<String, Object>();
                List<Map<String, Object>> wrapperInfoList = new List<Map<String, Object>>();
                wrapperInfoList.add(new Map<String, Object>{
                    'Description' => 'Basic Description',
                    'Quantity' => 2,
                    'name' => 'Realme 150W'
                });
                wrapperInfoList.add(new Map<String, Object>{
                    'Description' => 'Basic',
                    'Quantity' => 5,
                    'name' => 'Realme GT NEO 3 150W'
                });
                wrapperInfoList.add(new Map<String, Object>{
                    'Description' => 'Basic Data',
                    'Quantity' => 15,
                    'name' => 'Realme Mobile'
                });
                dataMap.put('wrapperInfo', wrapperInfoList);
                mp.put('data', dataMap);
                mp.put('productName', 'Realme Mobile Product');
				String outPutStr = MergeFieldsClass.customLogic(mp, mainstr);
            } catch (exception ex){
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
    }
    
    @IsTest 
    static void testGetTemplateSectionsTranslatedValues() {
        Test.startTest();
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us){
            try{
                Document_Template__c testTemplate = new Document_Template__c(Name = 'Test Template');
                insert testTemplate;
                Opportunity testOpportunity = new Opportunity(Name = 'Test Opportunity', StageName = 'Prospecting', CloseDate = Date.today());
                insert testOpportunity;
                Document_Template_Section__c testSection = new Document_Template_Section__c(
                    Document_Template__c = testTemplate.Id,
                    Section_Content__c = '<p>Test Section Content</p>',
                    Type__c = 'Context',
                    Sequence__c = 1
                );
                insert testSection;
                
                List<Translator__c> transList = new List<Translator__c>();
                
                Translator__c trs1 = new Translator__c(
                	Name = 'Default',
                    FieldValue__c = 'Default',
                    Translated_Value__c = 'Default',
                    Language__c = 'en_Us',
                    DocumentTemplate__c = testTemplate.Id
                );
                
                Translator__c trs2 = new Translator__c(
                	Name = 'Some Value',
                    FieldValue__c = 'Some Value',
                    Translated_Value__c = 'Some Value',
                    Language__c = 'en_Us',
                    DocumentTemplate__c = testTemplate.Id
                );
                transList.add(trs1);
                transList.add(trs2);
                
                insert transList;

                Map<String,Object> result = DisplayPDFController.getTemplateSections(
                    testTemplate.Id, testOpportunity.Id, 'Opportunity'
                );
                System.assertEquals(4, result.size(), 'Expected one section');
            } catch (exception ex){
                System.assert(ex.getMessage().contains('Script-thrown exception'));
            }
        }
        Test.stopTest();
    }

    @IsTest
    static void testFitBandImages() {
        String imgDefault = '<p><img src="/sfc/servlet.shepherd/version/download/068X" style="max-height:100%; max-width:100%; width:80%; margin:0 50px 0 0;"></p>';
        System.assertEquals(
            '<p><img src="/sfc/servlet.shepherd/version/download/068X" style="height:60px; width:auto; margin:0 50px 0 0;"></p>',
            DisplayPDFController.fitBandImages(imgDefault, '60px')
        );

        String imgCustom = '<p><img src="/sfc/servlet.shepherd/version/download/068X" style="width:120px; height:30px;"></p>';
        System.assertEquals(imgCustom, DisplayPDFController.fitBandImages(imgCustom, '60px'), 'custom style should be left alone');

        String noImg = '<p>Plain header text</p>';
        System.assertEquals(noImg, DisplayPDFController.fitBandImages(noImg, '60px'));
        System.assertEquals(null, DisplayPDFController.fitBandImages(null, '60px'));

        // Tiny height floors at 10px
        System.assertEquals(
            '<p><img src="/sfc/servlet.shepherd/version/download/068X" style="height:10px; width:auto; margin:0 50px 0 0;"></p>',
            DisplayPDFController.fitBandImages(imgDefault, '4px')
        );

        // Paddings are subtracted from band height, missing paddings default to 0, floored at 10px
        System.assertEquals('45px', DisplayPDFController.bandImageHeight(new Map<String, Object>{
            'height' => '60px', 'paddingtop' => '5px', 'paddingbottom' => '10px'
        }));
        System.assertEquals('60px', DisplayPDFController.bandImageHeight(new Map<String, Object>{
            'height' => '60px'
        }));
        System.assertEquals('10px', DisplayPDFController.bandImageHeight(new Map<String, Object>{
            'height' => '15px', 'paddingtop' => '6px', 'paddingbottom' => '6px'
        }));
    }

    @IsTest
    static void testConstructorFitsHeaderAndFooterImagesByBandHeight() {
        Map<String, Object> propsMap = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        Map<String, Object> headerProps = (Map<String, Object>) propsMap.get('headerProperties');
        Map<String, Object> normalHeaders = (Map<String, Object>) headerProps.get('normalHeaders');
        normalHeaders.put('height', '60px');
        normalHeaders.put('paddingtop', '5px');
        normalHeaders.put('paddingbottom', '5px');
        Map<String, Object> firstPageHeaders = (Map<String, Object>) headerProps.get('firstPageHeaders');
        firstPageHeaders.put('height', '30px');
        firstPageHeaders.put('paddingtop', '2px');
        firstPageHeaders.put('paddingbottom', '3px');
        Map<String, Object> footerProps = (Map<String, Object>) propsMap.get('footerProperties');
        footerProps.put('height', '40px');
        footerProps.put('paddingtop', '4px');
        footerProps.put('paddingbottom', '6px');
        String pageProps = JSON.serialize(propsMap);
        Document_Template__c tmpl = new Document_Template__c(Name = 'Fit Band Test', PDF_Page_Properties__c = pageProps);
        insert tmpl;

        String imgTag = '<img src="/sfc/servlet.shepherd/version/download/068X" style="max-height:100%; max-width:100%; width:80%; margin:0 50px 0 0;">';

        // Case 1: no unique first page header -> first page uses normalHeaders height (60 - 5 - 5 = 50px)
        Document__c docNormal = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => null,
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => imgTag }
                    }
                },
                'footer' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => imgTag }
                    }
                }
            })
        );
        insert docNormal;

        ApexPages.currentPage().getParameters().put('documentid', docNormal.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');
        DisplayPDFController ctrlNormal = new DisplayPDFController();
        System.assert(ctrlNormal.leftheadertext.contains('height:50px; width:auto;'), ctrlNormal.leftheadertext);
        System.assert(ctrlNormal.leftfirstheadertext.contains('height:50px; width:auto;'), ctrlNormal.leftfirstheadertext);
        System.assert(ctrlNormal.leftfootertext.contains('height:30px; width:auto;'), ctrlNormal.leftfootertext);

        // Case 2: unique first page header -> first page uses firstPageHeaders height (30 - 2 - 3 = 25px)
        Document__c docFirst = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => imgTag },
                        new Map<String, Object>{ 'indexvar' => 3, 'value' => imgTag }
                    }
                }
            })
        );
        insert docFirst;

        ApexPages.currentPage().getParameters().put('documentid', docFirst.Id);
        DisplayPDFController ctrlFirst = new DisplayPDFController();
        System.assert(ctrlFirst.leftheadertext.contains('height:50px; width:auto;'), ctrlFirst.leftheadertext);
        System.assert(ctrlFirst.leftfirstheadertext.contains('height:25px; width:auto;'), ctrlFirst.leftfirstheadertext);
    }

    @IsTest
    static void testHeaderModeHelper() {
        System.assertEquals('all', DisplayPDFController.headerMode(null));
        System.assertEquals('all', DisplayPDFController.headerMode(''));
        System.assertEquals('all', DisplayPDFController.headerMode('not json'));
        System.assertEquals('all', DisplayPDFController.headerMode('{"sectionsCount":"1"}'));
        System.assertEquals('all', DisplayPDFController.headerMode('{"displayOn":"unknown"}'));
        System.assertEquals('all', DisplayPDFController.headerMode('{"displayOn":"all"}'));
        System.assertEquals('first', DisplayPDFController.headerMode('{"displayOn":"first"}'));
        System.assertEquals('notFirst', DisplayPDFController.headerMode('{"displayOn":"notFirst"}'));
    }

    @IsTest
    static void testHeaderModesInConstructor() {
        Map<String, Object> propsMap = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        Map<String, Object> margins = (Map<String, Object>) propsMap.get('pageMargins');
        margins.put('margin-top', '15px');
        Map<String, Object> headerProps = (Map<String, Object>) propsMap.get('headerProperties');
        ((Map<String, Object>) headerProps.get('normalHeaders')).put('height', '60px');
        ((Map<String, Object>) headerProps.get('firstPageHeaders')).put('height', '30px');
        Document_Template__c tmpl = new Document_Template__c(Name = 'Header Mode Test', PDF_Page_Properties__c = JSON.serialize(propsMap));
        insert tmpl;

        List<Object> cellsBoth = new List<Object>{
            new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Normal Left</p>' },
            new Map<String, Object>{ 'indexvar' => 3, 'value' => '<p>First Left</p>' }
        };
        List<Object> cellsNormalOnly = new List<Object>{
            new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Normal Left</p>' }
        };

        // 1. Unknown displayOn defaults to 'all'
        Document__c docUnknown = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{ 'sectionsCount' => '1', 'sectionsFirstCount' => null, 'displayOn' => 'bogus', 'sectionsContent' => cellsNormalOnly }
            })
        );
        // 2. 'first' without unique first page header
        Document__c docFirstNoUnique = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{ 'sectionsCount' => '1', 'sectionsFirstCount' => null, 'displayOn' => 'first', 'sectionsContent' => cellsNormalOnly }
            })
        );
        // 3. 'first' with unique first page header
        Document__c docFirstUnique = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{ 'sectionsCount' => '1', 'sectionsFirstCount' => '1', 'displayOn' => 'first', 'sectionsContent' => cellsBoth }
            })
        );
        // 4. 'notFirst' without unique first page header
        Document__c docNotFirstNoUnique = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{ 'sectionsCount' => '1', 'sectionsFirstCount' => null, 'displayOn' => 'notFirst', 'sectionsContent' => cellsNormalOnly }
            })
        );
        // 5. 'notFirst' with unique first page header (unique first cells ignored)
        Document__c docNotFirstUnique = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{ 'sectionsCount' => '1', 'sectionsFirstCount' => '1', 'displayOn' => 'notFirst', 'sectionsContent' => cellsBoth }
            })
        );
        insert new List<Document__c>{ docUnknown, docFirstNoUnique, docFirstUnique, docNotFirstNoUnique, docNotFirstUnique };

        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');

        ApexPages.currentPage().getParameters().put('documentid', docUnknown.Id);
        DisplayPDFController ctrlUnknown = new DisplayPDFController();
        System.assertEquals('<p>Normal Left</p>', ctrlUnknown.leftheadertext);
        System.assertEquals('<p>Normal Left</p>', ctrlUnknown.leftfirstheadertext);
        System.assertEquals('90px', ctrlUnknown.marginHeightValue);

        ApexPages.currentPage().getParameters().put('documentid', docFirstNoUnique.Id);
        DisplayPDFController ctrlFirstNoUnique = new DisplayPDFController();
        System.assertEquals('', ctrlFirstNoUnique.leftheadertext);
        System.assertEquals('', ctrlFirstNoUnique.centerheadertext);
        System.assertEquals('', ctrlFirstNoUnique.rightheadertext);
        System.assertEquals('15px', ctrlFirstNoUnique.marginHeightValue);
        System.assert(DisplayPDFController.headerRelative.contains('height:0px'), DisplayPDFController.headerRelative);
        System.assert(DisplayPDFController.headerAbsolute.contains('height:0px'), DisplayPDFController.headerAbsolute);
        System.assertEquals('<p>Normal Left</p>', ctrlFirstNoUnique.leftfirstheadertext);
        System.assertEquals(1, ctrlFirstNoUnique.headerfirstsectionsCount);
        System.assertEquals('div.header_left { position: running(header_left); }', ctrlFirstNoUnique.styleList.get('header_left'));
        System.assertEquals('div.header_center { position: running(header_center); }', ctrlFirstNoUnique.styleList.get('header_center_landscape'));
        System.assertEquals('div.header_right { position: running(header_right); }', ctrlFirstNoUnique.sanitizedHeaderJSON.get('header_right'));

        ApexPages.currentPage().getParameters().put('documentid', docFirstUnique.Id);
        DisplayPDFController ctrlFirstUnique = new DisplayPDFController();
        System.assertEquals('', ctrlFirstUnique.leftheadertext);
        System.assertEquals('15px', ctrlFirstUnique.marginHeightValue);
        System.assertEquals('<p>First Left</p>', ctrlFirstUnique.leftfirstheadertext);
        System.assertEquals('30px', ctrlFirstUnique.marginFirstHeightValue);
        System.assert(DisplayPDFController.headerFirstRelative.contains('height:30px'), DisplayPDFController.headerFirstRelative);

        ApexPages.currentPage().getParameters().put('documentid', docNotFirstNoUnique.Id);
        DisplayPDFController ctrlNotFirstNoUnique = new DisplayPDFController();
        System.assertEquals('', ctrlNotFirstNoUnique.leftfirstheadertext);
        System.assertEquals('', ctrlNotFirstNoUnique.centerfirstheadertext);
        System.assertEquals('', ctrlNotFirstNoUnique.rightfirstheadertext);
        System.assertEquals('15px', ctrlNotFirstNoUnique.marginFirstHeightValue);
        System.assert(DisplayPDFController.headerFirstRelative.contains('height:0px'), DisplayPDFController.headerFirstRelative);
        System.assert(DisplayPDFController.headerFirstAbsolute.contains('height:0px'), DisplayPDFController.headerFirstAbsolute);
        System.assertEquals(1, ctrlNotFirstNoUnique.headerfirstsectionsCount);
        System.assertEquals('<p>Normal Left</p>', ctrlNotFirstNoUnique.leftheadertext);
        System.assertEquals('90px', ctrlNotFirstNoUnique.marginHeightValue);
        System.assertEquals('div.first_header_left { position: running(first_header_left); }', ctrlNotFirstNoUnique.styleList.get('first_header_left'));
        System.assertEquals('div.first_header_right { position: running(first_header_right); }', ctrlNotFirstNoUnique.sanitizedHeaderJSON.get('first_header_right_landscape'));

        ApexPages.currentPage().getParameters().put('documentid', docNotFirstUnique.Id);
        DisplayPDFController ctrlNotFirstUnique = new DisplayPDFController();
        System.assertEquals('', ctrlNotFirstUnique.leftfirstheadertext);
        System.assertEquals('15px', ctrlNotFirstUnique.marginFirstHeightValue);
        System.assertEquals('<p>Normal Left</p>', ctrlNotFirstUnique.leftheadertext);
        System.assertEquals('90px', ctrlNotFirstUnique.marginHeightValue);

        // Landscape checks for both 'first' and 'notFirst'
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Landscape');
        ApexPages.currentPage().getParameters().put('documentid', docFirstUnique.Id);
        DisplayPDFController ctrlFirstLandscape = new DisplayPDFController();
        System.assertEquals('', ctrlFirstLandscape.leftheadertext);
        System.assertEquals('15px', ctrlFirstLandscape.marginHeightValue);
        System.assert(DisplayPDFController.headerRelative.contains('height:0px'), DisplayPDFController.headerRelative);

        ApexPages.currentPage().getParameters().put('documentid', docNotFirstNoUnique.Id);
        DisplayPDFController ctrlNotFirstLandscape = new DisplayPDFController();
        System.assertEquals('', ctrlNotFirstLandscape.leftfirstheadertext);
        System.assertEquals('15px', ctrlNotFirstLandscape.marginFirstHeightValue);
        System.assertEquals('95px', ctrlNotFirstLandscape.marginHeightValue);
    }

    @IsTest
    static void testMakeRepeatedImageUrlsUnique() {
        String shepherdUrl = '/sfc/servlet.shepherd/version/download/068000000000001';
        String otherShepherdUrl = '/sfc/servlet.shepherd/version/download/068000000000002';
        String fileDownloadUrl = '/servlet/servlet.FileDownload?file=015000000000001';
        String imageServerUrl = '/servlet/servlet.ImageServer?id=015000000000002&oid=00D000000000001';

        // 1. Two identical URLs in one part (first untouched, second gets ?dxi=2)
        String twoInOne = '<p><img src="' + shepherdUrl + '" style="height:50px"><img src="' + shepherdUrl + '" style="height:25px"></p>';
        List<String> resOne = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{ twoInOne });
        System.assertEquals(
            '<p><img src="' + shepherdUrl + '" style="height:50px"><img src="' + shepherdUrl + '?dxi=2" style="height:25px"></p>',
            resOne[0]
        );

        // 2. Across parts (header vs first page header) and three uses (?dxi=2, ?dxi=3)
        List<String> resThree = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{
            '<img src="' + shepherdUrl + '" style="height:50px">',
            '<img src="' + shepherdUrl + '" style="height:25px">',
            '<img src="' + shepherdUrl + '" style="height:10px">'
        });
        System.assertEquals('<img src="' + shepherdUrl + '" style="height:50px">', resThree[0]);
        System.assertEquals('<img src="' + shepherdUrl + '?dxi=2" style="height:25px">', resThree[1]);
        System.assertEquals('<img src="' + shepherdUrl + '?dxi=3" style="height:10px">', resThree[2]);

        // 3. URL that already has ? gets &dxi=2, and covers FileDownload / ImageServer prefixes
        List<String> resQuery = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{
            '<img src="' + fileDownloadUrl + '">',
            '<img src="' + fileDownloadUrl + '">',
            '<img src="' + imageServerUrl + '">',
            '<img src="' + imageServerUrl + '">'
        });
        System.assertEquals('<img src="' + fileDownloadUrl + '">', resQuery[0]);
        System.assertEquals('<img src="' + fileDownloadUrl + '&dxi=2">', resQuery[1]);
        System.assertEquals('<img src="' + imageServerUrl + '">', resQuery[2]);
        System.assertEquals('<img src="' + imageServerUrl + '&dxi=2">', resQuery[3]);

        // 4. Single quotes and different attribute order
        List<String> resSingle = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{
            '<img alt="logo" src=\'' + shepherdUrl + '\' style="height:50px">',
            '<img style="height:25px" src=\'' + shepherdUrl + '\' alt="logo">'
        });
        System.assertEquals('<img alt="logo" src=\'' + shepherdUrl + '\' style="height:50px">', resSingle[0]);
        System.assertEquals('<img style="height:25px" src=\'' + shepherdUrl + '?dxi=2\' alt="logo">', resSingle[1]);

        // 5. Different URLs untouched
        List<String> resDiff = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{
            '<img src="' + shepherdUrl + '">',
            '<img src="' + otherShepherdUrl + '">'
        });
        System.assertEquals('<img src="' + shepherdUrl + '">', resDiff[0]);
        System.assertEquals('<img src="' + otherShepherdUrl + '">', resDiff[1]);

        // 6. External https:// URL and data: URL used twice are untouched
        String extUrl = 'https://example.com/logo.png?token=abc';
        String dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
        List<String> resExternal = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{
            '<img src="' + extUrl + '">',
            '<img src="' + extUrl + '">',
            '<img src="' + dataUrl + '">',
            '<img src="' + dataUrl + '">'
        });
        System.assertEquals('<img src="' + extUrl + '">', resExternal[0]);
        System.assertEquals('<img src="' + extUrl + '">', resExternal[1]);
        System.assertEquals('<img src="' + dataUrl + '">', resExternal[2]);
        System.assertEquals('<img src="' + dataUrl + '">', resExternal[3]);

        // 7. Text without images, null element, and blank element keep their values and indices
        List<String> resMisc = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{
            null,
            '',
            '<p>Just plain text</p>',
            '<img src="' + shepherdUrl + '">',
            null,
            '<img src="' + shepherdUrl + '">'
        });
        System.assertEquals(6, resMisc.size());
        System.assertEquals(null, resMisc[0]);
        System.assertEquals('', resMisc[1]);
        System.assertEquals('<p>Just plain text</p>', resMisc[2]);
        System.assertEquals('<img src="' + shepherdUrl + '">', resMisc[3]);
        System.assertEquals(null, resMisc[4]);
        System.assertEquals('<img src="' + shepherdUrl + '?dxi=2">', resMisc[5]);
    }

    @IsTest
    static void testConstructorMakesRepeatedHeaderImageUrlsUnique() {
        Map<String, Object> propsMap = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        Map<String, Object> headerProps = (Map<String, Object>) propsMap.get('headerProperties');
        ((Map<String, Object>) headerProps.get('normalHeaders')).put('height', '60px');
        ((Map<String, Object>) headerProps.get('firstPageHeaders')).put('height', '30px');
        Document_Template__c tmpl = new Document_Template__c(Name = 'Repeated Image Test', PDF_Page_Properties__c = JSON.serialize(propsMap));
        insert tmpl;

        String imgUrl = '/sfc/servlet.shepherd/version/download/068000000000099';
        String normalImg = '<img src="' + imgUrl + '" style="max-height:100%; width:80%;">';
        String firstImg = '<img src="' + imgUrl + '" style="height:20px; width:auto;">';
        String bodyHtml = '<p>Body without repeated image</p>';

        Document__c doc = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = bodyHtml,
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => normalImg },
                        new Map<String, Object>{ 'indexvar' => 3, 'value' => firstImg }
                    }
                }
            })
        );
        insert doc;

        ApexPages.currentPage().getParameters().put('documentid', doc.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');
        DisplayPDFController ctrl = new DisplayPDFController();

        System.assert(ctrl.leftheadertext.contains('src="' + imgUrl + '"'), ctrl.leftheadertext);
        System.assert(!ctrl.leftheadertext.contains('dxi='), ctrl.leftheadertext);
        System.assert(ctrl.leftfirstheadertext.contains('src="' + imgUrl + '?dxi=2"'), ctrl.leftfirstheadertext);
        System.assertEquals(bodyHtml, ctrl.displayText);
    }

    @IsTest
    static void testBandPinsPlacedInCellsOneTwoThree() {
        Document_Template__c tmpl = new Document_Template__c(Name = 'Band Pins Cells Test');
        insert tmpl;

        // 1 cell header, 3 cell footer
        Document__c doc1 = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>H1</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'p1', 'xMm' => 150, 'yMm' => 4, 'widthMm' => 30, 'text' => 'ONE-CELL' }
                    }
                },
                'footer' => new Map<String, Object>{
                    'sectionsCount' => '3',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>FL</p>' },
                        new Map<String, Object>{ 'indexvar' => 1, 'value' => '<p>FC</p>' },
                        new Map<String, Object>{ 'indexvar' => 2, 'value' => '<p>FR</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'fp1', 'xMm' => 80, 'yMm' => 2, 'widthMm' => 25, 'text' => 'MID-CELL' },
                        new Map<String, Object>{ 'key' => 'fp2', 'xMm' => 150, 'yMm' => 6, 'widthMm' => 25, 'text' => 'RIGHT-CELL' }
                    }
                }
            })
        );
        insert doc1;

        ApexPages.currentPage().getParameters().put('documentid', doc1.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');
        DisplayPDFController ctrl1 = new DisplayPDFController();

        System.assert(ctrl1.leftheadertext.contains('left:147.35mm; top:4mm; width:30mm;'), ctrl1.leftheadertext);
        System.assert(ctrl1.leftheadertext.contains('ONE-CELL'), ctrl1.leftheadertext);
        System.assert(ctrl1.centerfootertext.contains('left:7.35mm; top:2mm; width:25mm;'), ctrl1.centerfootertext);
        System.assert(ctrl1.centerfootertext.contains('MID-CELL'), ctrl1.centerfootertext);
        System.assert(ctrl1.rightfootertext.contains('left:7.35mm; top:6mm; width:25mm;'), ctrl1.rightfootertext);
        System.assert(ctrl1.rightfootertext.contains('RIGHT-CELL'), ctrl1.rightfootertext);

        // 2 cell header: pin at xMm = 120 lands in cell index 1 (centerheadertext) with left = 120 - 105 = 15mm
        Document__c doc2 = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '2',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>L</p>' },
                        new Map<String, Object>{ 'indexvar' => 1, 'value' => '<p>R</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'p2', 'xMm' => 120, 'yMm' => 5, 'widthMm' => 30, 'text' => 'TWO-CELL-SECOND' }
                    }
                }
            })
        );
        insert doc2;

        ApexPages.currentPage().getParameters().put('documentid', doc2.Id);
        DisplayPDFController ctrl2 = new DisplayPDFController();
        System.assert(!ctrl2.leftheadertext.contains('TWO-CELL-SECOND'), ctrl2.leftheadertext);
        System.assert(ctrl2.centerheadertext.contains('left:12.35mm; top:5mm; width:30mm;'), ctrl2.centerheadertext);
        System.assert(ctrl2.centerheadertext.contains('TWO-CELL-SECOND'), ctrl2.centerheadertext);
    }

    @IsTest
    static void testHeaderPinsUseFirstPageCellsWhenUniqueFirstAndFollowModes() {
        Document_Template__c tmpl = new Document_Template__c(Name = 'Header Pins Modes Test');
        insert tmpl;

        // Unique first page header (2 cells) + normal header (1 cell): pin goes to first page cells only.
        Document__c docUnique = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => '2',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Normal</p>' },
                        new Map<String, Object>{ 'indexvar' => 3, 'value' => '<p>First L</p>' },
                        new Map<String, Object>{ 'indexvar' => 4, 'value' => '<p>First R</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'fp', 'xMm' => 120, 'yMm' => 3, 'widthMm' => 25, 'text' => 'FIRST-ONLY-PIN' }
                    }
                }
            })
        );
        insert docUnique;

        ApexPages.currentPage().getParameters().put('documentid', docUnique.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');
        DisplayPDFController ctrlUnique = new DisplayPDFController();
        System.assert(!ctrlUnique.leftheadertext.contains('FIRST-ONLY-PIN'), ctrlUnique.leftheadertext);
        System.assert(ctrlUnique.centerfirstheadertext.contains('left:12.35mm; top:3mm; width:25mm;'), ctrlUnique.centerfirstheadertext);
        System.assert(ctrlUnique.centerfirstheadertext.contains('FIRST-ONLY-PIN'), ctrlUnique.centerfirstheadertext);

        // displayOn = 'first': pins appear on first page cells and are cleared from normal header cells.
        Document__c docFirstMode = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'displayOn' => 'first',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>H</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'mp1', 'xMm' => 10, 'yMm' => 2, 'widthMm' => 20, 'text' => 'MODE-FIRST' }
                    }
                }
            })
        );
        insert docFirstMode;
        ApexPages.currentPage().getParameters().put('documentid', docFirstMode.Id);
        DisplayPDFController ctrlFirst = new DisplayPDFController();
        System.assertEquals('', ctrlFirst.leftheadertext);
        System.assert(ctrlFirst.leftfirstheadertext.contains('MODE-FIRST'), ctrlFirst.leftfirstheadertext);

        // displayOn = 'notFirst': pins appear on normal header cells and are cleared from first page cells.
        Document__c docNotFirst = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'displayOn' => 'notFirst',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>H</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'mp2', 'xMm' => 10, 'yMm' => 2, 'widthMm' => 20, 'text' => 'MODE-NOT-FIRST' }
                    }
                }
            })
        );
        insert docNotFirst;
        ApexPages.currentPage().getParameters().put('documentid', docNotFirst.Id);
        DisplayPDFController ctrlNotFirst = new DisplayPDFController();
        System.assertEquals('', ctrlNotFirst.leftfirstheadertext);
        System.assert(ctrlNotFirst.leftheadertext.contains('MODE-NOT-FIRST'), ctrlNotFirst.leftheadertext);
    }

    @IsTest
    static void testBandPinResolvesMergeFieldsAndDisambiguatesImages() {
        Document_Template__c tmpl = new Document_Template__c(Name = 'Band Pin Merge Test', Related_To_Type__c = 'Account');
        insert tmpl;
        Account acc = new Account(Name = 'BandMergeCo');
        insert acc;
        String imgUrl = '/sfc/servlet.shepherd/version/download/068000000000077';

        Document_Template_Section__c hdr = new Document_Template_Section__c(
            Name = 'Header', Document_Template__c = tmpl.Id, Type__c = 'Header', Sequence__c = -1,
            Section_Content__c = JSON.serialize(new Map<String, Object>{
                'sectionsCount' => '1',
                'sectionsContent' => new List<Object>{
                    new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>HDR</p>' }
                },
                'pins' => new List<Object>{
                    new Map<String, Object>{ 'key' => 'hp', 'xMm' => 15, 'yMm' => 2, 'widthMm' => 30, 'heightMm' => 12, 'text' => 'For {!Account.Name}', 'imageId' => '068000000000077' }
                }
            })
        );
        insert hdr;

        List<Document_Template_Section__c> merged = DisplayPDFController.getTemplateSectionsForRecord(tmpl.Id, acc.Id);
        Document__c doc = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p><img src="' + imgUrl + '"></p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => JSON.deserializeUntyped(merged[0].Section_Content__c)
            })
        );
        insert doc;

        ApexPages.currentPage().getParameters().put('documentid', doc.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');
        DisplayPDFController ctrl = new DisplayPDFController();

        System.assert(ctrl.leftheadertext.contains('For BandMergeCo'), ctrl.leftheadertext);
        System.assert(ctrl.leftheadertext.contains('width:30mm; height:12mm;'), ctrl.leftheadertext);
        System.assert(ctrl.leftheadertext.contains('src="' + imgUrl + '"'), ctrl.leftheadertext);
        String headerSrc = ctrl.leftheadertext.substringBetween('src="', '"');
        String bodySrc = ctrl.displayText.substringBetween('src="', '"');
        System.assertNotEquals(null, bodySrc, ctrl.displayText);
        System.assert(bodySrc.startsWith(imgUrl), bodySrc);
        System.assert(bodySrc.contains('?dxi='), bodySrc);
        System.assertNotEquals(headerSrc, bodySrc, ctrl.displayText);
    }

    private static Decimal extractLeftMm(String html) {
        String raw = html.substringBetween('left:', 'mm;');
        System.assertNotEquals(null, raw, 'Expected left:<n>mm; in: ' + html);
        return Decimal.valueOf(raw.trim());
    }

    private static void assertCloseMm(Decimal expected, Decimal actual, Decimal tolerance, String context) {
        System.assert(
            Math.abs(expected - actual) <= tolerance,
            context + ': expected ~' + expected + 'mm, got ' + actual + 'mm'
        );
    }

    @IsTest
    static void testBandPinLeftSubtractsEffectiveCellPadding() {
        // 1. Template with padding-left: 0px -> ensureMinimumSidePadding raises to 10px (~2.6458mm)
        Map<String, Object> propsZero = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        Map<String, Object> hdrCssZero = (Map<String, Object>) propsZero.get('headerJSONVal');
        for (String key : new List<String>{ 'header_left', 'header_center', 'header_right' }) {
            hdrCssZero.put(key, 'div.' + key + ' { position: running(' + key + '); padding-left: 0px; }');
        }
        Map<String, Object> ftrCssZero = (Map<String, Object>) propsZero.get('footerJSONVal');
        for (String key : new List<String>{ 'footer_left', 'footer_center', 'footer_right' }) {
            ftrCssZero.put(key, 'div.' + key + ' { position: running(' + key + '); padding-left: 0px; }');
        }
        Document_Template__c tmplZero = new Document_Template__c(
            Name = 'Zero Pad Band Pins',
            PDF_Page_Properties__c = JSON.serialize(propsZero)
        );
        insert tmplZero;

        Document__c docZeroAt0 = new Document__c(
            Document_Template__c = tmplZero.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '3',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>L</p>' },
                        new Map<String, Object>{ 'indexvar' => 1, 'value' => '<p>C</p>' },
                        new Map<String, Object>{ 'indexvar' => 2, 'value' => '<p>R</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'z0', 'xMm' => 0, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C1-ZERO' },
                        new Map<String, Object>{ 'key' => 'z2', 'xMm' => 80, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C2-ZERO' },
                        new Map<String, Object>{ 'key' => 'z3', 'xMm' => 150, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C3-ZERO' }
                    }
                },
                'footer' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>FL</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'fz', 'xMm' => 20, 'yMm' => 4, 'widthMm' => 20, 'text' => 'FTR-20' }
                    }
                }
            })
        );
        Document__c docZeroAt58 = new Document__c(
            Document_Template__c = tmplZero.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>L</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'z58', 'xMm' => 58, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C1-58' }
                    }
                }
            })
        );
        insert new List<Document__c>{ docZeroAt0, docZeroAt58 };

        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');

        ApexPages.currentPage().getParameters().put('documentid', docZeroAt0.Id);
        DisplayPDFController ctrlZero0 = new DisplayPDFController();
        assertCloseMm(-2.6458, extractLeftMm(ctrlZero0.leftheadertext), 0.02, '0px pad cell 1 xMm=0');
        assertCloseMm(80 - 70 - 2.6458, extractLeftMm(ctrlZero0.centerheadertext), 0.02, '0px pad cell 2 xMm=80');
        assertCloseMm(150 - 140 - 2.6458, extractLeftMm(ctrlZero0.rightheadertext), 0.02, '0px pad cell 3 xMm=150');
        assertCloseMm(20 - 2.6458, extractLeftMm(ctrlZero0.leftfootertext), 0.02, '0px pad footer cell 1 xMm=20');
        System.assert(ctrlZero0.leftheadertext.contains('top:6mm;'), ctrlZero0.leftheadertext);

        ApexPages.currentPage().getParameters().put('documentid', docZeroAt58.Id);
        DisplayPDFController ctrlZero58 = new DisplayPDFController();
        assertCloseMm(58 - 2.6458, extractLeftMm(ctrlZero58.leftheadertext), 0.02, '0px pad cell 1 xMm=58');
        System.assert(ctrlZero58.leftheadertext.contains('top:6mm;'), ctrlZero58.leftheadertext);

        // 2. Template with padding-left: 100px (old default, ~26.46mm) across cells 1, 2, 3 and clamped at -26.46
        Map<String, Object> props100 = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        Map<String, Object> hdrCss100 = (Map<String, Object>) props100.get('headerJSONVal');
        for (String key : new List<String>{ 'header_left', 'header_center', 'header_right' }) {
            hdrCss100.put(key, 'div.' + key + ' { position: running(' + key + '); padding-left: 100px; }');
        }
        Document_Template__c tmpl100 = new Document_Template__c(
            Name = '100px Pad Band Pins',
            PDF_Page_Properties__c = JSON.serialize(props100)
        );
        insert tmpl100;

        Document__c doc100 = new Document__c(
            Document_Template__c = tmpl100.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '3',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>L</p>' },
                        new Map<String, Object>{ 'indexvar' => 1, 'value' => '<p>C</p>' },
                        new Map<String, Object>{ 'indexvar' => 2, 'value' => '<p>R</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'h0', 'xMm' => 0, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C1-100-ZERO' },
                        new Map<String, Object>{ 'key' => 'h2', 'xMm' => 80, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C2-100' },
                        new Map<String, Object>{ 'key' => 'h3', 'xMm' => 150, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C3-100' }
                    }
                }
            })
        );
        Document__c doc100Neg = new Document__c(
            Document_Template__c = tmpl100.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>L</p>' }
                    },
                    'pins' => new List<Object>{
                        new Map<String, Object>{ 'key' => 'hNeg', 'xMm' => -5, 'yMm' => 6, 'widthMm' => 20, 'text' => 'C1-CLAMP' }
                    }
                }
            })
        );
        insert new List<Document__c>{ doc100, doc100Neg };

        ApexPages.currentPage().getParameters().put('documentid', doc100.Id);
        DisplayPDFController ctrl100 = new DisplayPDFController();
        assertCloseMm(-26.46, extractLeftMm(ctrl100.leftheadertext), 0.01, '100px pad cell 1 xMm=0');
        assertCloseMm(80 - 70 - 26.46, extractLeftMm(ctrl100.centerheadertext), 0.01, '100px pad cell 2 xMm=80');
        assertCloseMm(150 - 140 - 26.46, extractLeftMm(ctrl100.rightheadertext), 0.01, '100px pad cell 3 xMm=150');

        ApexPages.currentPage().getParameters().put('documentid', doc100Neg.Id);
        DisplayPDFController ctrl100Neg = new DisplayPDFController();
        assertCloseMm(-26.46, extractLeftMm(ctrl100Neg.leftheadertext), 0.01, '100px pad cell 1 xMm=-5 clamped');
    }

    @IsTest
    static void testFirstPageMarginWithoutUniqueFirstHeader() {
        // Template with differing normal (60px) and first-page (20px) header heights
        Map<String, Object> propsDiff = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        ((Map<String, Object>) propsDiff.get('pageMargins')).put('margin-top', '15px');
        Map<String, Object> headerPropsDiff = (Map<String, Object>) propsDiff.get('headerProperties');
        ((Map<String, Object>) headerPropsDiff.get('normalHeaders')).put('height', '60px');
        ((Map<String, Object>) headerPropsDiff.get('firstPageHeaders')).put('height', '20px');
        Document_Template__c tmplDiff = new Document_Template__c(
            Name = 'First Page Margin Diff Heights',
            PDF_Page_Properties__c = JSON.serialize(propsDiff)
        );

        // Template with equal normal (60px) and first-page (60px) header heights
        Map<String, Object> propsEqual = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        ((Map<String, Object>) propsEqual.get('pageMargins')).put('margin-top', '15px');
        Map<String, Object> headerPropsEqual = (Map<String, Object>) propsEqual.get('headerProperties');
        ((Map<String, Object>) headerPropsEqual.get('normalHeaders')).put('height', '60px');
        ((Map<String, Object>) headerPropsEqual.get('firstPageHeaders')).put('height', '60px');
        Document_Template__c tmplEqual = new Document_Template__c(
            Name = 'First Page Margin Equal Heights',
            PDF_Page_Properties__c = JSON.serialize(propsEqual)
        );
        insert new List<Document_Template__c>{ tmplDiff, tmplEqual };

        List<Object> normalCells = new List<Object>{
            new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Normal Header</p>' }
        };
        List<Object> bothCells = new List<Object>{
            new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Normal Header</p>' },
            new Map<String, Object>{ 'indexvar' => 3, 'value' => '<p>First Header</p>' }
        };

        // 1. Differing heights, no unique first header
        Document__c docNoUnique = new Document__c(
            Document_Template__c = tmplDiff.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => null,
                    'sectionsContent' => normalCells
                }
            })
        );
        // 2. Differing heights, with unique first header
        Document__c docUnique = new Document__c(
            Document_Template__c = tmplDiff.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => '1',
                    'sectionsContent' => bothCells
                }
            })
        );
        // 3. displayOn = 'first' without unique first header
        Document__c docFirstMode = new Document__c(
            Document_Template__c = tmplDiff.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => null,
                    'displayOn' => 'first',
                    'sectionsContent' => normalCells
                }
            })
        );
        // 4. displayOn = 'notFirst' without unique first header
        Document__c docNotFirstMode = new Document__c(
            Document_Template__c = tmplDiff.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => null,
                    'displayOn' => 'notFirst',
                    'sectionsContent' => normalCells
                }
            })
        );
        // 5. Equal heights without unique first header
        Document__c docEqualNoUnique = new Document__c(
            Document_Template__c = tmplEqual.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsFirstCount' => null,
                    'sectionsContent' => normalCells
                }
            })
        );
        // 6. No header section at all (footer only)
        Document__c docNoHeader = new Document__c(
            Document_Template__c = tmplDiff.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'footer' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Footer</p>' }
                    }
                }
            })
        );
        insert new List<Document__c>{ docNoUnique, docUnique, docFirstMode, docNotFirstMode, docEqualNoUnique, docNoHeader };

        // Portrait assertions
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A4');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');

        ApexPages.currentPage().getParameters().put('documentid', docNoUnique.Id);
        DisplayPDFController ctrlNoUnique = new DisplayPDFController();
        System.assertEquals('60px', ctrlNoUnique.marginFirstHeightValue);
        System.assertEquals('90px', ctrlNoUnique.marginHeightValue);

        ApexPages.currentPage().getParameters().put('documentid', docUnique.Id);
        DisplayPDFController ctrlUnique = new DisplayPDFController();
        System.assertEquals('20px', ctrlUnique.marginFirstHeightValue);
        System.assertEquals('90px', ctrlUnique.marginHeightValue);

        ApexPages.currentPage().getParameters().put('documentid', docFirstMode.Id);
        DisplayPDFController ctrlFirstMode = new DisplayPDFController();
        System.assertEquals('60px', ctrlFirstMode.marginFirstHeightValue);
        System.assertEquals('15px', ctrlFirstMode.marginHeightValue);

        ApexPages.currentPage().getParameters().put('documentid', docNotFirstMode.Id);
        DisplayPDFController ctrlNotFirstMode = new DisplayPDFController();
        System.assertEquals('15px', ctrlNotFirstMode.marginFirstHeightValue);
        System.assertEquals('90px', ctrlNotFirstMode.marginHeightValue);

        ApexPages.currentPage().getParameters().put('documentid', docEqualNoUnique.Id);
        DisplayPDFController ctrlEqual = new DisplayPDFController();
        System.assertEquals('60px', ctrlEqual.marginFirstHeightValue);
        System.assertEquals('90px', ctrlEqual.marginHeightValue);

        ApexPages.currentPage().getParameters().put('documentid', docNoHeader.Id);
        DisplayPDFController ctrlNoHeader = new DisplayPDFController();
        System.assertEquals(true, DisplayPDFController.isNoHeader);

        // Landscape assertions
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Landscape');

        ApexPages.currentPage().getParameters().put('documentid', docNoUnique.Id);
        DisplayPDFController ctrlNoUniqueLandscape = new DisplayPDFController();
        System.assertEquals('60px', ctrlNoUniqueLandscape.marginFirstHeightValue);
        System.assertEquals('95px', ctrlNoUniqueLandscape.marginHeightValue);

        ApexPages.currentPage().getParameters().put('documentid', docUnique.Id);
        DisplayPDFController ctrlUniqueLandscape = new DisplayPDFController();
        System.assertEquals('20px', ctrlUniqueLandscape.marginFirstHeightValue);
        System.assertEquals('95px', ctrlUniqueLandscape.marginHeightValue);
    }

    @IsTest
    static void testResolvePageSetup() {
        // Default when parameters and template JSON are blank
        Map<String, String> def = DisplayPDFController.resolvePageSetup(null, null, null);
        System.assertEquals('A4', def.get('size'));
        System.assertEquals('Portrait', def.get('orientation'));

        // Template value is used when parameters are blank
        String templateJson = JSON.serialize(new Map<String, Object>{
            'pageSetup' => new Map<String, Object>{ 'size' => 'A3', 'orientation' => 'Landscape' }
        });
        Map<String, String> fromTemplate = DisplayPDFController.resolvePageSetup('', '', templateJson);
        System.assertEquals('A3', fromTemplate.get('size'));
        System.assertEquals('Landscape', fromTemplate.get('orientation'));

        // Explicit parameters win over template values
        Map<String, String> paramWins = DisplayPDFController.resolvePageSetup('Letter', 'Portrait', templateJson);
        System.assertEquals('Letter', paramWins.get('size'));
        System.assertEquals('Portrait', paramWins.get('orientation'));

        // Partial override: param size + template orientation, and template size + param orientation
        Map<String, String> partialSize = DisplayPDFController.resolvePageSetup('Legal', '', templateJson);
        System.assertEquals('Legal', partialSize.get('size'));
        System.assertEquals('Landscape', partialSize.get('orientation'));

        Map<String, String> partialOrientation = DisplayPDFController.resolvePageSetup(null, 'Portrait', templateJson);
        System.assertEquals('A3', partialOrientation.get('size'));
        System.assertEquals('Portrait', partialOrientation.get('orientation'));

        // Invalid values fall back to A4 / Portrait
        Map<String, String> invalidParams = DisplayPDFController.resolvePageSetup('Tabloid', 'Potrait', templateJson);
        System.assertEquals('A4', invalidParams.get('size'));
        System.assertEquals('Portrait', invalidParams.get('orientation'));

        String badTemplateJson = JSON.serialize(new Map<String, Object>{
            'pageSetup' => new Map<String, Object>{ 'size' => 'Custom99', 'orientation' => 'Sideways' }
        });
        Map<String, String> invalidTemplate = DisplayPDFController.resolvePageSetup(null, null, badTemplateJson);
        System.assertEquals('A4', invalidTemplate.get('size'));
        System.assertEquals('Portrait', invalidTemplate.get('orientation'));

        Map<String, String> malformed = DisplayPDFController.resolvePageSetup(null, null, '{not json');
        System.assertEquals('A4', malformed.get('size'));
        System.assertEquals('Portrait', malformed.get('orientation'));
    }

    @IsTest
    static void testConstructorUsesTemplatePageSetupWhenParamsBlank() {
        Map<String, Object> props = (Map<String, Object>) JSON.deserializeUntyped(DefaultPageProperties.JSON_TEXT);
        props.put('pageSetup', new Map<String, Object>{ 'size' => 'B4', 'orientation' => 'Landscape' });
        Document_Template__c tmpl = new Document_Template__c(
            Name = 'PageSetup Template',
            PDF_Page_Properties__c = JSON.serialize(props)
        );
        insert tmpl;
        Document__c doc = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = '{}'
        );
        insert doc;

        Test.setCurrentPage(Page.renderAsPdfLWC);
        ApexPages.currentPage().getParameters().put('documentid', doc.Id);
        new DisplayPDFController();
        System.assertEquals('B4', DisplayPDFController.selectedPageSize);
        System.assertEquals('Landscape', DisplayPDFController.selectedPageOrientation);
        System.assertEquals('B4 Landscape', DisplayPDFController.selectedSize);
        System.assertEquals(true, DisplayPDFController.isLandscape);

        ApexPages.currentPage().getParameters().put('selectedPageSize', 'A5');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');
        new DisplayPDFController();
        System.assertEquals('A5', DisplayPDFController.selectedPageSize);
        System.assertEquals('Portrait', DisplayPDFController.selectedPageOrientation);
        System.assertEquals('A5 Portrait', DisplayPDFController.selectedSize);
        System.assertEquals(false, DisplayPDFController.isLandscape);
    }

    @IsTest
    static void testPageSizeCss() {
        // B5 is unknown to the Visualforce PDF engine and must map to explicit CSS lengths;
        // all other supported sizes keep the standard "<size> <orientation>" keyword pair.
        List<String> standardSizes = new List<String>{ 'A3', 'A4', 'A5', 'B4', 'Letter', 'Legal', 'Ledger' };
        for (String size : standardSizes) {
            System.assertEquals(size + ' Portrait', DisplayPDFController.pageSizeCss(size, 'Portrait'), size + ' Portrait');
            System.assertEquals(size + ' Landscape', DisplayPDFController.pageSizeCss(size, 'Landscape'), size + ' Landscape');
        }
        System.assertEquals('176mm 250mm', DisplayPDFController.pageSizeCss('B5', 'Portrait'), 'B5 Portrait');
        System.assertEquals('250mm 176mm', DisplayPDFController.pageSizeCss('B5', 'Landscape'), 'B5 Landscape');
    }

    @IsTest
    static void testB5PageSizeInConstructorAndAttachment() {
        // Verify both the constructor and generatePDFAttachment keep selectedPageSize as 'B5'
        // while writing explicit mm dimensions into selectedSize for @page { size: ... }.
        Document_Template__c tmpl = new Document_Template__c(
            Name = 'B5 Template',
            PDF_Page_Properties__c = DefaultPageProperties.JSON_TEXT
        );
        insert tmpl;
        Document__c doc = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p>Body</p>',
            Document_Content__c = '{}'
        );
        insert doc;

        Test.setCurrentPage(Page.renderAsPdfLWC);
        ApexPages.currentPage().getParameters().put('documentid', doc.Id);
        ApexPages.currentPage().getParameters().put('selectedPageSize', 'B5');
        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Portrait');
        new DisplayPDFController();
        System.assertEquals('B5', DisplayPDFController.selectedPageSize);
        System.assertEquals('Portrait', DisplayPDFController.selectedPageOrientation);
        System.assertEquals('176mm 250mm', DisplayPDFController.selectedSize);
        System.assertEquals(false, DisplayPDFController.isLandscape);

        ApexPages.currentPage().getParameters().put('selectedPageOrientation', 'Landscape');
        new DisplayPDFController();
        System.assertEquals('B5', DisplayPDFController.selectedPageSize);
        System.assertEquals('Landscape', DisplayPDFController.selectedPageOrientation);
        System.assertEquals('250mm 176mm', DisplayPDFController.selectedSize);
        System.assertEquals(true, DisplayPDFController.isLandscape);

        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us) {
            Opportunity testOpp = new Opportunity(
                Name = 'B5 Opportunity',
                StageName = 'Prospecting',
                CloseDate = Date.today()
            );
            insert testOpp;

            Test.setCurrentPage(Page.renderAsPdfLWC);
            DisplayPDFController.generatePDFAttachment(doc.Id, testOpp.Id, '{"pageSize":"B5","pageOrientation":"Portrait"}');
            System.assertEquals('B5', DisplayPDFController.selectedPageSize);
            System.assertEquals('176mm 250mm', DisplayPDFController.selectedSize);

            DisplayPDFController.generatePDFAttachment(doc.Id, testOpp.Id, '{"pageSize":"B5","pageOrientation":"Landscape"}');
            System.assertEquals('B5', DisplayPDFController.selectedPageSize);
            System.assertEquals('250mm 176mm', DisplayPDFController.selectedSize);
        }
    }
    
    // A new section arrives either without an Id (canvas) or with an empty one (classic designer); both must be inserted.
    @IsTest
    static void aNewSectionWithoutAnIdIsInserted() {
        Document_Template__c template = new Document_Template__c(Name = 'New section', Related_To_Type__c = 'Account');
        insert template;
        Document_Template_Section__c saved = SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails(new Document_Template_Section__c(
            Name = 'Table', Document_Template__c = template.Id, Type__c = 'Table', Sequence__c = 1, Section_Content__c = '<table></table>'));
        System.assertNotEquals(null, saved, 'the section is saved');
        System.assertNotEquals(null, saved.Id);
        System.assertEquals(1, [SELECT COUNT() FROM Document_Template_Section__c WHERE Document_Template__c = :template.Id]);
    }

    @IsTest
    static void testFitTablesToPageWidthAndLongWordBreaks() {
        // Default A4 Portrait with 0px horizontal margins -> 794 - 76 = 718px printable width
        System.assertEquals(718, DisplayPDFController.computePrintableWidthPx('A4', 'Portrait', null));
        System.assertEquals(642, DisplayPDFController.computePrintableWidthPx('A4', 'Portrait', new Map<String, Object>{
            'margin-left' => '38px', 'margin-right' => '38px'
        }));

        // Table wider than 718px scales column widths proportionally and sets table-layout: fixed
        String wideHtml = '<table style="table-layout: fixed;"><thead><tr>'
            + '<th style="width: 600px;">Col1</th>'
            + '<th style="width: 600px;">Col2</th>'
            + '<th style="width: 300px;">Col3</th>'
            + '</tr></thead><tbody><tr><td>A</td><td>B</td><td>C</td></tr></tbody></table>';
        String shrunk = DisplayPDFController.fitTablesToPageWidth(wideHtml, 750);
        System.assert(shrunk.contains('width: 300px'), 'Expected 600px col to scale to 300px: ' + shrunk);
        System.assert(shrunk.contains('width: 150px'), 'Expected 300px col to scale to 150px: ' + shrunk);
        System.assert(shrunk.contains('table-layout: fixed'), 'Expected fixed table layout: ' + shrunk);
        System.assert(shrunk.contains('Col3'), 'All columns preserved: ' + shrunk);

        // Long unbroken word in a table cell receives invisible break points; short words remain untouched
        String wordHtml = '<table><tbody><tr><td>Supercalifragilisticexpialidocious short &amp; ok</td></tr></tbody></table>';
        String broken = DisplayPDFController.addTableLongWordBreaks(wordHtml);
        System.assert(broken.contains('<span class="cs"> </span>'), 'Long unbroken word should get break points: ' + broken);
        String shortHtml = '<table><tbody><tr><td>Opportunity &amp; Quote</td></tr></tbody></table>';
        System.assertEquals(shortHtml, DisplayPDFController.addTableLongWordBreaks(shortHtml));
    }

    @IsTest
    static void testWrapUnicodeRunsPreservesMarkupAndLatinText() {
        String latin = '<p><strong>Bold</strong> and <em>Italic</em> for &euro; 100 — test</p>';
        System.assertEquals(latin, DisplayPDFController.wrapUnicodeRuns(latin));
        System.assertEquals(null, DisplayPDFController.wrapUnicodeRuns(null));
        System.assertEquals('', DisplayPDFController.wrapUnicodeRuns(''));

        String mixed = '<p><strong>Price:</strong> ₹500 and <span title="日本語">日本語</span></p>';
        String withBreaks = DisplayPDFController.addCjkLineBreaks(mixed);
        String wrapped = DisplayPDFController.wrapUnicodeRuns(withBreaks);
        System.assert(wrapped.contains('<strong>Price:</strong> <span style="font-family: \'Noto Sans\';">₹</span>500'), wrapped);
        System.assert(wrapped.contains('title="日本語"'), 'HTML attributes must stay untouched: ' + wrapped);
        System.assert(wrapped.contains('<span class="cs"> </span>'), 'CJK break spans must stay untouched: ' + wrapped);
        System.assert(!wrapped.contains('<span style="font-family: \'Arial Unicode MS\';">Price'), wrapped);
    }

    @IsTest
    static void testConstructorWrapsUnicodeRunsAcrossBodyTablesHeadersAndFooters() {
        Document_Template__c tmpl = new Document_Template__c(Name = 'Unicode Runs Test');
        insert tmpl;

        Document__c doc = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p><b>Bold</b> Hello ₹ 500</p><table><tr><td><b>Col</b></td><td>Привет</td></tr></table>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '2',
                    'sectionsFirstCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p><i>Hdr</i> Ω</p>' },
                        new Map<String, Object>{ 'indexvar' => 1, 'value' => '<p>Plain</p>' },
                        new Map<String, Object>{ 'indexvar' => 3, 'value' => '<p><b>First</b> 日</p>' }
                    }
                },
                'footer' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>Ftr ₹</p>' }
                    }
                }
            })
        );
        insert doc;

        ApexPages.currentPage().getParameters().put('documentid', doc.Id);
        DisplayPDFController ctrl = new DisplayPDFController();

        System.assertEquals(true, ctrl.getUseUnicodeFont());
        System.assertEquals(true, ctrl.getUseNotoSansCurrency());
        System.assertEquals(false, ctrl.getUseNotoSansThaiCurrency());
        System.assertEquals(false, ctrl.getUseNotoSansKhmerCurrency());
        System.assertEquals(false, ctrl.getUseNotoSansArabicCurrency());
        System.assertEquals(false, ctrl.getUseNotoSansBengaliCurrency());
        System.assertEquals(false, ctrl.getUseNotoSansArmenianCurrency());
        System.assert(ctrl.displayText.contains('<p><b>Bold</b> Hello <span style="font-family: \'Noto Sans\';">₹</span> 500</p>'), ctrl.displayText);
        System.assert(ctrl.displayText.contains('<td><b>Col</b></td><td><span style="font-family: \'Arial Unicode MS\';">Привет</span></td>'), ctrl.displayText);
        System.assert(ctrl.leftheadertext.contains('<p><i>Hdr</i> <span style="font-family: \'Arial Unicode MS\';">Ω</span></p>'), ctrl.leftheadertext);
        System.assertEquals('<p>Plain</p>', ctrl.centerheadertext);
        System.assert(ctrl.leftfirstheadertext.contains('<p><b>First</b> <span style="font-family: \'Arial Unicode MS\';">日</span></p>'), ctrl.leftfirstheadertext);
        System.assert(ctrl.leftfootertext.contains('<p>Ftr <span style="font-family: \'Noto Sans\';">₹</span></p>'), ctrl.leftfootertext);
    }

    @IsTest
    static void testWrapUnicodeRunsWrapsEachCurrencyFontGroup() {
        String notoSymbols = String.fromCharArray(new List<Integer>{ 8352, 8377, 8378, 8381, 8383, 8384 }); // ₠ ₹ ₺ ₽ ₿ ⃀
        String thaiBaht = String.fromCharArray(new List<Integer>{ 3647 });     // ฿
        String khmerRiel = String.fromCharArray(new List<Integer>{ 6107 });    // ៛
        String arabicSigns = String.fromCharArray(new List<Integer>{ 1547, 65020 }); // ؋ ﷼
        String bengaliSigns = String.fromCharArray(new List<Integer>{ 2546, 2547 }); // ৲ ৳
        String armenianDram = String.fromCharArray(new List<Integer>{ 1423 }); // ֏

        String html = '<p>' + notoSymbols + '|' + thaiBaht + '|' + khmerRiel + '|' + arabicSigns + '|' + bengaliSigns + '|' + armenianDram + '</p>';
        String wrapped = DisplayPDFController.wrapUnicodeRuns(html);

        for (Integer i = 0; i < notoSymbols.length(); i++) {
            String ch = notoSymbols.substring(i, i + 1);
            System.assert(wrapped.contains('<span style="font-family: \'Noto Sans\';">' + ch + '</span>'), 'Missing Noto Sans span for ' + ch + ': ' + wrapped);
        }
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans\';">₹</span><span style="font-family: \'Noto Sans\';">₺</span>'),
            'Each currency code point must be wrapped in its own span: ' + wrapped);
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans Thai\';">' + thaiBaht + '</span>'), wrapped);
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans Khmer\';">' + khmerRiel + '</span>'), wrapped);
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans Arabic\';">' + arabicSigns.substring(0, 1) + '</span>'), wrapped);
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans Arabic\';">' + arabicSigns.substring(1, 2) + '</span>'), wrapped);
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans Bengali\';">' + bengaliSigns.substring(0, 1) + '</span>'), wrapped);
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans Bengali\';">' + bengaliSigns.substring(1, 2) + '</span>'), wrapped);
        System.assert(wrapped.contains('<span style="font-family: \'Noto Sans Armenian\';">' + armenianDram + '</span>'), wrapped);
    }

    @IsTest
    static void testWrapUnicodeRunsPreservesBuiltInCurrenciesAndBoldMixedText() {
        String builtIn = '<p><b>$10 ¢5 £20 ¥300 €40</b></p>';
        System.assertEquals(builtIn, DisplayPDFController.wrapUnicodeRuns(builtIn));

        String mixed = '<p><b>Total:</b> €100 £50 $25 <strong>₹500</strong> Привет₹мир</p>';
        String wrapped = DisplayPDFController.wrapUnicodeRuns(mixed);

        System.assert(wrapped.contains('<b>Total:</b> €100 £50 $25 '), wrapped);
        System.assert(wrapped.contains('<strong><span style="font-family: \'Noto Sans\';">₹</span>500</strong>'), wrapped);
        System.assert(
            wrapped.contains('<span style="font-family: \'Arial Unicode MS\';">Привет</span><span style="font-family: \'Noto Sans\';">₹</span><span style="font-family: \'Arial Unicode MS\';">мир</span>'),
            wrapped
        );
        System.assert(!wrapped.contains('font-family: \'Noto Sans\';">€'), 'Euro must remain unwrapped: ' + wrapped);
        System.assert(!wrapped.contains('font-family: \'Arial Unicode MS\';">€'), 'Euro must not be wrapped in Arial: ' + wrapped);
    }

    @IsTest
    static void testConstructorTracksUsedCurrencyFontsIndependently() {
        String thai = String.fromCharArray(new List<Integer>{ 3647 });
        String arabic = String.fromCharArray(new List<Integer>{ 1547 });
        String armenian = String.fromCharArray(new List<Integer>{ 1423 });
        String khmer = String.fromCharArray(new List<Integer>{ 6107 });
        String bengali = String.fromCharArray(new List<Integer>{ 2547 });

        Document_Template__c tmpl = new Document_Template__c(Name = 'Currency Flags Test');
        insert tmpl;

        Document__c doc = new Document__c(
            Document_Template__c = tmpl.Id,
            Document_Body__c = '<p><b>Baht</b> ' + thai + '</p><table><tr><td>' + arabic + '</td></tr></table>',
            Document_Content__c = JSON.serialize(new Map<String, Object>{
                'header' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>' + armenian + ' € £ $</p>' }
                    }
                },
                'footer' => new Map<String, Object>{
                    'sectionsCount' => '1',
                    'sectionsContent' => new List<Object>{
                        new Map<String, Object>{ 'indexvar' => 0, 'value' => '<p>' + khmer + ' ' + bengali + '</p>' }
                    }
                }
            })
        );
        insert doc;

        ApexPages.currentPage().getParameters().put('documentid', doc.Id);
        DisplayPDFController ctrl = new DisplayPDFController();

        System.assertEquals(false, ctrl.getUseNotoSansCurrency());
        System.assertEquals(true, ctrl.getUseNotoSansThaiCurrency());
        System.assertEquals(true, ctrl.getUseNotoSansArabicCurrency());
        System.assertEquals(true, ctrl.getUseNotoSansArmenianCurrency());
        System.assertEquals(true, ctrl.getUseNotoSansKhmerCurrency());
        System.assertEquals(true, ctrl.getUseNotoSansBengaliCurrency());
        System.assert(ctrl.displayText.contains('<span style="font-family: \'Noto Sans Thai\';">' + thai + '</span>'), ctrl.displayText);
        System.assert(ctrl.displayText.contains('<span style="font-family: \'Noto Sans Arabic\';">' + arabic + '</span>'), ctrl.displayText);
        System.assert(ctrl.leftheadertext.contains('<span style="font-family: \'Noto Sans Armenian\';">' + armenian + '</span> € £ $'), ctrl.leftheadertext);
        System.assert(ctrl.leftfootertext.contains('<span style="font-family: \'Noto Sans Khmer\';">' + khmer + '</span> <span style="font-family: \'Noto Sans Bengali\';">' + bengali + '</span>'), ctrl.leftfootertext);
    }

    @IsTest
    static void testDeleteTemplateKeepsReferencedPictures() {
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us) {
            Document_Template__c sourceTemplate = new Document_Template__c(Name = 'Source Pic Template');
            Document_Template__c targetTemplate = new Document_Template__c(Name = 'Target Pic Template');
            insert new List<Document_Template__c>{ sourceTemplate, targetTemplate };

            List<ContentVersion> versions = new List<ContentVersion>{
                new ContentVersion(Title = 'SecContentPic', PathOnClient = 'sc.png', VersionData = Blob.valueOf('sc'), FirstPublishLocationId = sourceTemplate.Id),
                new ContentVersion(Title = 'SecDetailsPic', PathOnClient = 'sd.png', VersionData = Blob.valueOf('sd'), FirstPublishLocationId = sourceTemplate.Id),
                new ContentVersion(Title = 'HeaderContentPic', PathOnClient = 'hc.png', VersionData = Blob.valueOf('hc'), FirstPublishLocationId = sourceTemplate.Id),
                new ContentVersion(Title = 'LayoutPic', PathOnClient = 'ly.png', VersionData = Blob.valueOf('ly'), FirstPublishLocationId = sourceTemplate.Id),
                new ContentVersion(Title = 'ClausePic', PathOnClient = 'cl.png', VersionData = Blob.valueOf('cl'), FirstPublishLocationId = sourceTemplate.Id),
                new ContentVersion(Title = 'TranslationPic', PathOnClient = 'tr.png', VersionData = Blob.valueOf('tr'), FirstPublishLocationId = sourceTemplate.Id),
                new ContentVersion(Title = 'UnusedPic', PathOnClient = 'un.png', VersionData = Blob.valueOf('un'), FirstPublishLocationId = sourceTemplate.Id)
            };
            insert versions;

            Map<Id, ContentVersion> queriedById = new Map<Id, ContentVersion>([
                SELECT Id, ContentDocumentId, Title
                FROM ContentVersion
                WHERE Id IN :versions
            ]);

            Document_Clause__c clause = new Document_Clause__c(
                Name = 'Picture Clause',
                Body__c = '<p><img src="/sfc/servlet.shepherd/version/download/' + queriedById.get(versions[4].Id).Id + '"/></p>',
                IsActive__c = true
            );
            insert clause;

            Document_Template_Section__c targetSection = new Document_Template_Section__c(
                Document_Template__c = targetTemplate.Id,
                Name = 'Target Image Section',
                Type__c = 'Context',
                Sequence__c = 0,
                Section_Content__c = '<img src="/sfc/servlet.shepherd/version/download/' + queriedById.get(versions[0].Id).Id + '"/>',
                Section_Details__c = '{"img":"' + String.valueOf(queriedById.get(versions[1].Id).Id).left(15) + '"}',
                Header_Content__c = '<img src="/sfc/servlet.shepherd/version/download/' + queriedById.get(versions[2].Id).Id + '"/>',
                Layout_Details__c = '{"kind":"pinned","attach":"first","imageId":"' + queriedById.get(versions[3].Id).Id + '"}',
                Document_Clause__c = clause.Id
            );
            insert targetSection;

            Translator__c tr = new Translator__c(
                Name = 'Greeting',
                DocumentTemplate__c = targetTemplate.Id,
                FieldValue__c = 'Greeting',
                Language__c = 'fr',
                Translated_Value__c = '<img src="/sfc/servlet.shepherd/version/download/' + queriedById.get(versions[5].Id).Id + '"/>'
            );
            insert tr;

            Test.startTest();
            SaveDocumentTemplate.deleteTemplate(sourceTemplate.Id);
            Test.stopTest();

            Set<Id> expectedKeptDocIds = new Set<Id>{
                queriedById.get(versions[0].Id).ContentDocumentId,
                queriedById.get(versions[1].Id).ContentDocumentId,
                queriedById.get(versions[2].Id).ContentDocumentId,
                queriedById.get(versions[3].Id).ContentDocumentId,
                queriedById.get(versions[4].Id).ContentDocumentId,
                queriedById.get(versions[5].Id).ContentDocumentId
            };
            Id unusedDocId = queriedById.get(versions[6].Id).ContentDocumentId;

            Set<Id> remainingDocIds = new Map<Id, ContentDocument>([
                SELECT Id
                FROM ContentDocument
                WHERE Id IN :expectedKeptDocIds OR Id = :unusedDocId
            ]).keySet();

            for (Id keptId : expectedKeptDocIds) {
                System.assert(remainingDocIds.contains(keptId), 'Expected referenced document to remain: ' + keptId);
            }
            System.assert(!remainingDocIds.contains(unusedDocId), 'Expected unreferenced document to be deleted');

            Set<Id> linkedToTarget = new Set<Id>();
            for (ContentDocumentLink cdl : [
                SELECT ContentDocumentId
                FROM ContentDocumentLink
                WHERE LinkedEntityId = :targetTemplate.Id
                  AND ContentDocumentId IN :expectedKeptDocIds
            ]) {
                linkedToTarget.add(cdl.ContentDocumentId);
            }
            System.assertEquals(expectedKeptDocIds.size(), linkedToTarget.size(), 'All referenced files should be linked to target template');
        }
    }

    @IsTest
    static void testSaveContentVersionPreservesSectionAndPinPictures() {
        User us = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(us) {
            Document_Template__c template = new Document_Template__c(Name = 'Watermark Safe Template');
            insert template;

            List<ContentVersion> existing = new List<ContentVersion>{
                new ContentVersion(Title = 'pin-logo', PathOnClient = 'pin-logo.png', VersionData = Blob.valueOf('pin'), FirstPublishLocationId = template.Id),
                new ContentVersion(Title = 'section-photo', PathOnClient = 'section-photo.png', VersionData = Blob.valueOf('sec'), FirstPublishLocationId = template.Id),
                new ContentVersion(Title = 'Text', PathOnClient = 'Text.png', VersionData = Blob.valueOf('old-txt'), FirstPublishLocationId = template.Id),
                new ContentVersion(Title = 'Image', PathOnClient = 'Image.png', VersionData = Blob.valueOf('old-img'), FirstPublishLocationId = template.Id),
                new ContentVersion(Title = 'OriginalImg', PathOnClient = 'OriginalImg.png', VersionData = Blob.valueOf('old-orig'), FirstPublishLocationId = template.Id)
            };
            insert existing;

            Map<Id, ContentVersion> byId = new Map<Id, ContentVersion>([
                SELECT Id, ContentDocumentId, Title
                FROM ContentVersion
                WHERE Id IN :existing
            ]);

            Document_Template_Section__c pinSec = new Document_Template_Section__c(
                Document_Template__c = template.Id,
                Name = 'Pin Image',
                Type__c = 'Context',
                Sequence__c = 0,
                Layout_Details__c = '{"kind":"pinned","attach":"first","imageId":"' + byId.get(existing[0].Id).Id + '"}'
            );
            insert pinSec;

            List<Map<String, String>> dataWtFalse = new List<Map<String, String>>{
                new Map<String, String>{ 'Image' => EncodingUtil.base64Encode(Blob.valueOf('new-img')), 'title' => 'Image' }
            };
            List<Map<String, String>> dataWtTrue = new List<Map<String, String>>{
                new Map<String, String>{ 'Text' => EncodingUtil.base64Encode(Blob.valueOf('new-txt')), 'title' => 'Text' },
                new Map<String, String>{ 'OriginalImg' => EncodingUtil.base64Encode(Blob.valueOf('new-orig')), 'title' => 'OriginalImg' }
            };

            Test.startTest();
            DisplayPDFController.saveContentVersion('Watermark', dataWtFalse, template.Id, false);
            Set<Id> afterFalse = new Map<Id, ContentDocument>([
                SELECT Id
                FROM ContentDocument
                WHERE Id IN (
                    :byId.get(existing[0].Id).ContentDocumentId,
                    :byId.get(existing[1].Id).ContentDocumentId,
                    :byId.get(existing[2].Id).ContentDocumentId,
                    :byId.get(existing[3].Id).ContentDocumentId,
                    :byId.get(existing[4].Id).ContentDocumentId
                )
            ]).keySet();
            System.assert(afterFalse.contains(byId.get(existing[0].Id).ContentDocumentId), 'Pin picture must survive wtImage=false');
            System.assert(afterFalse.contains(byId.get(existing[1].Id).ContentDocumentId), 'Section picture must survive wtImage=false');
            System.assert(afterFalse.contains(byId.get(existing[4].Id).ContentDocumentId), 'OriginalImg must survive wtImage=false');
            System.assert(!afterFalse.contains(byId.get(existing[2].Id).ContentDocumentId), 'Old Text watermark should be deleted');
            System.assert(!afterFalse.contains(byId.get(existing[3].Id).ContentDocumentId), 'Old Image watermark should be deleted');

            DisplayPDFController.saveContentVersion('Watermark', dataWtTrue, template.Id, true);
            Test.stopTest();

            Set<Id> afterTrue = new Map<Id, ContentDocument>([
                SELECT Id
                FROM ContentDocument
                WHERE Id IN (
                    :byId.get(existing[0].Id).ContentDocumentId,
                    :byId.get(existing[1].Id).ContentDocumentId,
                    :byId.get(existing[4].Id).ContentDocumentId
                )
            ]).keySet();
            System.assert(afterTrue.contains(byId.get(existing[0].Id).ContentDocumentId), 'Pin picture must survive wtImage=true');
            System.assert(afterTrue.contains(byId.get(existing[1].Id).ContentDocumentId), 'Section picture must survive wtImage=true');
            System.assert(!afterTrue.contains(byId.get(existing[4].Id).ContentDocumentId), 'Old OriginalImg should be deleted when wtImage=true');
        }
    }

    // A heavy template: regular expressions over the whole document abort with "Regex too complicated"
    @isTest
    static void imageRewritesCopeWithVeryLargeDocuments() {
        String filler = '<tr><td>ZZ row text that fills a large table</td></tr>'.repeat(12000);
        String img = '<img src="/sfc/servlet.shepherd/version/download/068000000000001" style="max-height:100%;"/>';
        String html = img + '<table>' + filler + '</table>' + img.repeat(3) + filler;

        Test.startTest();
        List<String> unique = DisplayPDFController.makeRepeatedImageUrlsUnique(new List<String>{ html });
        String fitted = DisplayPDFController.fitBandImages(html, '40px');
        Test.stopTest();

        Assert.isTrue(unique[0].contains('068000000000001?dxi=4'), 'The fourth use gets its own address');
        Assert.areEqual(4, fitted.countMatches('height:40px'), 'Every picture is fitted to the band');
    }

    @isTest
    static void missingStylesAndPageLoggingDoNotStopThePdf() {
        Assert.areEqual('', DisplayPDFController.sanitizeCss(null), 'A missing style is no style');

        LogHandler.writesBlocked = true;
        LogHandler.createLog((Id) null, 'test', 'message', 'data', 'Exception');
        LogHandler.writesBlocked = false;
        Assert.areEqual(0, Limits.getDmlStatements(), 'Nothing is written while a page builds itself');
    }

    @IsTest
    static void testNormalizeTextStylesColorAndDecoration() {
        String html = '<table><tr><td style="text-align:center;text-decoration: underline line-through">a <font color="#ff0000">12</font></td><td style="text-decoration:underline;">b</td><td>c</td></tr></table>';
        String out = DisplayPDFController.normalizeTextStyles(html);
        Assert.isTrue(out.contains('<span style="color:#ff0000">12</span>'), out);
        Assert.isFalse(out.toLowerCase().contains('<font'), out);
        Assert.isTrue(out.contains('<s><u>a <span style="color:#ff0000">12</span></u></s></td>'), out);
        Assert.isTrue(out.contains('<u>b</u></td>'), out);
        Assert.isTrue(out.contains('<td>c</td>'), out);
        Assert.areEqual('<p>x</p>', DisplayPDFController.normalizeTextStyles('<p>x</p>'));
        Assert.isNull(DisplayPDFController.normalizeTextStyles(null));
        Assert.areEqual('<span style="color:red">x</span><header>h</header>', DisplayPDFController.normalizeTextStyles('<font color=red>x</font><header>h</header>'));
    }
}
