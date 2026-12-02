# Candidate 2: Swap body order of `header_*` and `first_header_*` running elements

## Rationale
In `renderAsPdfLWC.page` (lines 484-584), `<div class="first_header_*">` is emitted before `<div class="header_*">`. Both sit at `y = 0` before `<div class="content">`. If Flying Saucer's running-element lookup has an order dependency when both are registered at `y = 0`, placing `<div class="header_*">` first and `<div class="first_header_*">` second tests whether registration order affects page 1.

## What to check in the PDF
- **Mode `all` + unique first**: Check whether page 1 now renders `first_header_left` (`95 x 22.5 pt`) instead of `header_left` (`190 x 45 pt`), and verify pages 2+ still render `header_left` (`190 x 45 pt`).

## Patch

```diff
--- a/force-app/main/default/pages/renderAsPdfLWC.page
+++ b/force-app/main/default/pages/renderAsPdfLWC.page
@@ -481,6 +481,56 @@
         </style>
     </head>
     
+    <apex:outputText rendered="{!if(headersectionsCount== 1,true,false)}">
+        <div class="header_left">
+            <div style="{!headerRelative}">
+                <div style="{!headerAbsolute}">
+                    <apex:outputText value="{!leftheadertext}" escape="false" />
+                </div>
+            </div>
+        </div>
+    </apex:outputText>
+    
+    <apex:outputText rendered="{!if(headersectionsCount== 2,true,false)}">
+        <div class="header_left">
+            <div style="{!headerRelative}">
+                <div style="{!headerAbsolute}">
+                    <apex:outputText value="{!leftheadertext}" escape="false" />
+                </div>
+            </div>
+        </div>
+        <div class="header_center">
+            <div style="{!headerRelative}">
+                <div style="{!headerAbsolute}">
+                    <apex:outputText value="{!centerheadertext}" escape="false" />
+                </div>
+            </div>
+        </div>
+    </apex:outputText>
+    
+    <apex:outputText rendered="{!if(headersectionsCount== 3,true,false)}">	
+        <div class="header_left">
+            <div style="{!headerRelative}">
+                <div style="{!headerAbsolute}">
+                    <apex:outputText value="{!leftheadertext}" escape="false" />
+                </div>
+            </div>
+        </div>
+        <div class="header_center">
+            <div style="{!headerRelative}">
+                <div style="{!headerAbsolute}">
+                    <apex:outputText value="{!centerheadertext}" escape="false" />
+                </div>
+            </div>
+        </div>
+        <div class="header_right">
+            <div style="{!headerRelative}">
+                <div style="{!headerAbsolute}">
+                    <apex:outputText value="{!rightheadertext}" escape="false" />
+                </div>
+            </div>
+        </div>
+    </apex:outputText>
+    
     <apex:outputText rendered="{!if(headerfirstsectionsCount== 1,true,false)}">
         <div class="first_header_left">
             <div style="{!headerFirstRelative}">
@@ -532,56 +582,6 @@
         </div>
     </apex:outputText>
     
-    <apex:outputText rendered="{!if(headersectionsCount== 1,true,false)}">
-        <div class="header_left">
-            <div style="{!headerRelative}">
-                <div style="{!headerAbsolute}">
-                    <apex:outputText value="{!leftheadertext}" escape="false" />
-                </div>
-            </div>
-        </div>
-    </apex:outputText>
-    
-    <apex:outputText rendered="{!if(headersectionsCount== 2,true,false)}">
-        <div class="header_left">
-            <div style="{!headerRelative}">
-                <div style="{!headerAbsolute}">
-                    <apex:outputText value="{!leftheadertext}" escape="false" />
-                </div>
-            </div>
-        </div>
-        <div class="header_center">
-            <div style="{!headerRelative}">
-                <div style="{!headerAbsolute}">
-                    <apex:outputText value="{!centerheadertext}" escape="false" />
-                </div>
-            </div>
-        </div>
-    </apex:outputText>
-    
-    <apex:outputText rendered="{!if(headersectionsCount== 3,true,false)}">	
-        <div class="header_left">
-            <div style="{!headerRelative}">
-                <div style="{!headerAbsolute}">
-                    <apex:outputText value="{!leftheadertext}" escape="false" />
-                </div>
-            </div>
-        </div>
-        <div class="header_center">
-            <div style="{!headerRelative}">
-                <div style="{!headerAbsolute}">
-                    <apex:outputText value="{!centerheadertext}" escape="false" />
-                </div>
-            </div>
-        </div>
-        <div class="header_right">
-            <div style="{!headerRelative}">
-                <div style="{!headerAbsolute}">
-                    <apex:outputText value="{!rightheadertext}" escape="false" />
-                </div>
-            </div>
-        </div>
-    </apex:outputText>
     
     <apex:outputText rendered="{!if(footersectionsCount== 1,true,false)}">
         <div class="footer_left">
```
